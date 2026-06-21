const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  code: { type: String, required: true },
  language: { type: String, required: true, default: 'javascript' },
  result: {
    bugs: [{ type: String }],
    security_issues: [{ type: String }],
    optimizations: [{ type: String }],
    best_practices: [{ type: String }],
    quality_score: { type: Number, min: 0, max: 10 },
    complexity: { type: String, enum: ['low', 'medium', 'high'] },
    summary: { type: String }
  },
  rawOutput: { type: String },
  tokensUsed: { type: Number }
}, { timestamps: true });

module.exports = mongoose.model('Review', reviewSchema);
