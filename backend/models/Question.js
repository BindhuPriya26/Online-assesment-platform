const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema({
  questionText: { type: String, required: true },
  type: { type: String, enum: ['mcq', 'coding', 'text'], required: true },
  options: {
    A: String,
    B: String,
    C: String,
    D: String
  },
  correctAnswer: String,
  starterCode: String,
  expectedOutput: String,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Question || mongoose.model('Question', QuestionSchema);
