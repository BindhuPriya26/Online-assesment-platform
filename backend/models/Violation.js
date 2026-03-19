const mongoose = require('mongoose');

const ViolationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  test: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true },
  type: { 
    type: String, 
    enum: ['no_face', 'multiple_faces', 'tab_switch', 'window_blur', 'gaze_deviation', 'fullscreen_exit'],
    required: true 
  },
  evidence: String, // path to image/video evidence
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Violation || mongoose.model('Violation', ViolationSchema);
