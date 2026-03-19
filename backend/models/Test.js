const mongoose = require('mongoose');

const TestSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  username: { type: String, required: true },
  testName: { type: String, required: true },
  answers: [{
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question' },
    answer: String,
    isCorrect: Boolean
  }],
  score: Number,
  duration: Number, // in seconds
  violations: { type: Number, default: 0 },
  completed: { type: Boolean, default: false },
  startTime: Date,
  endTime: Date
});

module.exports = mongoose.models.Test || mongoose.model('Test', TestSchema);
