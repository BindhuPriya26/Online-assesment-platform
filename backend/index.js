require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

// Initialize Express app
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/proctored_assessment', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));

// Models
const User = require('./models/User');
const Question = require('./models/Question');
const Test = require('./models/Test');
const Violation = require('./models/Violation');

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Socket.IO Connection
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  socket.on('register', async ({ userId, role }) => {
    socket.join(userId);
    console.log(`User ${userId} (${role}) registered for updates`);
  });

  socket.on('testStarted', async ({ userId, username, testName, startTime }) => {
    try {
      const test = await Test.findOne({ user: userId, completed: false });
      if (!test) {
        const newTest = new Test({
          user: userId,
          username,
          testName,
          startTime: new Date(startTime),
          violations: 0
        });
        await newTest.save();
      }

      io.emit('dashboardUpdate', await getDashboardData());
    } catch (err) {
      console.error('Error handling test start:', err);
    }
  });

  socket.on('proctoringViolation', async ({ userId, type, count }) => {
    try {
      const test = await Test.findOne({ user: userId, completed: false });
      if (test) {
        test.violations = count;
        await test.save();

        const violation = new Violation({
          user: userId,
          test: test._id,
          type,
          timestamp: new Date()
        });
        await violation.save();

        io.emit('dashboardUpdate', await getDashboardData());
        io.to(userId).emit('proctoringAlert', {
          message: `Violation detected: ${getViolationMessage(type)}`,
          level: count >= 3 ? 'danger' : 'warning'
        });
      }
    } catch (err) {
      console.error('Error handling violation:', err);
    }
  });

  socket.on('testSubmitted', async ({ userId, testId }) => {
    try {
      const test = await Test.findById(testId);
      if (test && test.user.toString() === userId) {
        test.completed = true;
        test.endTime = new Date();
        await test.save();

        io.emit('dashboardUpdate', await getDashboardData());
        io.to(userId).emit('testSubmitted', { userId });
      }
    } catch (err) {
      console.error('Error handling test submission:', err);
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Helper Functions
async function getDashboardData() {
  const totalUsers = await User.countDocuments();
  const totalTests = await Test.countDocuments();
  const totalQuestions = await Question.countDocuments();
  const activeTests = await Test.countDocuments({ completed: false });
  const activeSessions = await Test.find({ completed: false })
    .populate('user', 'username')
    .lean();

  return {
    totalUsers,
    totalTests,
    totalQuestions,
    activeTests,
    activeSessions: activeSessions.map(session => ({
      username: session.user.username,
      testName: session.testName,
      startTime: session.startTime,
      violations: session.violations
    }))
  };
}

function getViolationMessage(type) {
  const messages = {
    'no_face': 'No face detected',
    'multiple_faces': 'Multiple faces detected',
    'tab_switch': 'Tab/window switch detected',
    'window_blur': 'Window focus lost',
    'gaze_deviation': 'Gaze deviation detected',
    'fullscreen_exit': 'Fullscreen mode exited'
  };
  return messages[type] || 'Unknown violation';
}

// Routes

// Health check root route
app.get('/', (req, res) => {
  res.json({ success: true, message: 'Proctoring API running' });
});

// Authentication Routes
app.post('/api/register', async (req, res) => {
  try {
    const { username, email, password, role } = req.body;
    
    // Validate input
    if (!username || !email || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    // Check if user exists
    const existingUser = await User.findOne({ $or: [{ username }, { email }] });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Username or email already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const user = new User({
      username,
      email,
      password: hashedPassword,
      role: role || 'student'
    });

    await user.save();

    // Create token
    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });

    res.status(201).json({ success: true, user, token });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    // Check if user exists
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Invalid credentials' });
    }

    // Create token
    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });

    res.json({ success: true, user, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.post('/api/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ success: false, message: 'No user with that email' });
    }

    // Generate reset token (in a real app, you'd send an email)
    const resetToken = uuidv4();
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    res.json({ success: true, message: 'Password reset link sent to email' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Protected Routes Middleware
const authMiddleware = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(401).json({ success: false, message: 'Not authorized' });
  }
};

const adminMiddleware = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access required' });
  }
  next();
};

// Dashboard Routes
app.get('/api/dashboard', authMiddleware, async (req, res) => {
  try {
    const data = await getDashboardData();
    res.json({ success: true, ...data });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Question Routes
app.get('/api/questions', authMiddleware, async (req, res) => {
  try {
    const questions = await Question.find();
    res.json({ success: true, questions });
  } catch (err) {
    console.error('Get questions error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.post('/api/questions', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { questionText, type, options, correctAnswer, starterCode, expectedOutput } = req.body;

    // Validate input
    if (!questionText || !type) {
      return res.status(400).json({ success: false, message: 'Question text and type are required' });
    }

    if (type === 'mcq' && (!options || !correctAnswer)) {
      return res.status(400).json({ success: false, message: 'Options and correct answer are required for MCQ' });
    }

    // Create question
    const question = new Question({
      questionText,
      type,
      options,
      correctAnswer,
      starterCode,
      expectedOutput,
      createdBy: req.user._id
    });

    await question.save();

    io.emit('questionAdded');
    res.status(201).json({ success: true, question });
  } catch (err) {
    console.error('Add question error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.delete('/api/questions/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const question = await Question.findByIdAndDelete(req.params.id);
    if (!question) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    io.emit('questionDeleted');
    res.json({ success: true, message: 'Question deleted' });
  } catch (err) {
    console.error('Delete question error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Test Routes
app.get('/api/user/tests', authMiddleware, async (req, res) => {
  try {
    const tests = await Test.find({ user: req.user._id, completed: true })
      .sort({ endTime: -1 })
      .limit(5);
    res.json({ success: true, tests });
  } catch (err) {
    console.error('Get user tests error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

app.post('/api/submit-test', authMiddleware, async (req, res) => {
  try {
    const { answers, duration, violations } = req.body;

    // Find active test
    const test = await Test.findOne({ user: req.user._id, completed: false });
    if (!test) {
      return res.status(400).json({ success: false, message: 'No active test found' });
    }

    // Calculate score (simplified)
    const questions = await Question.find({ _id: { $in: answers.map(a => a.questionId) } });
    let score = 0;
    
    answers.forEach(answer => {
      const question = questions.find(q => q._id.toString() === answer.questionId);
      if (question) {
        if (question.type === 'mcq' && question.correctAnswer === answer.answer) {
          score++;
        }
        // For coding/text questions, you'd need manual grading
      }
    });

    // Update test
    test.answers = answers;
    test.score = (score / questions.length) * 100;
    test.duration = duration;
    test.violations = violations;
    test.completed = true;
    test.endTime = new Date();

    await test.save();

    io.emit('testSubmitted', { userId: req.user._id, testId: test._id });
    res.json({ success: true, test });
  } catch (err) {
    console.error('Submit test error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// File Upload (for potential image evidence)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/evidence';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({ storage });

app.post('/api/upload-evidence', authMiddleware, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded' });
  }
  res.json({ success: true, filePath: `/uploads/evidence/${req.file.filename}` });
});

// Start Server
const PORT = process.env.PORT || 5000;

// Use a small helper to retry if the port is already in use.
function startServer(port, retries = 0) {
  // Remove previous error listeners to avoid duplicate handling when retrying
  server.removeAllListeners('error');

  server.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && retries < 5) {
      const nextPort = Number(port) + 1;
      console.warn(`Port ${port} in use, retrying with port ${nextPort}...`);
      // Retry with next port
      startServer(nextPort, retries + 1);
    } else {
      console.error('Server error:', err);
      process.exit(1);
    }
  });
}

startServer(PORT);
