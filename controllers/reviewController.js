const Review = require('../models/Review');
const { callWithFallback, buildReviewMessages, parseJSON, MODELS } = require('../services/hfService');

exports.createReview = async (req, res) => {
  const { code, language = 'javascript' } = req.body;
  if (!code || code.trim().length < 10)
    return res.status(400).json({ message: 'Please provide code to review' });
  if (code.length > 8000)
    return res.status(400).json({ message: 'Code is too long. Please keep it under 8000 characters.' });

  const messages = buildReviewMessages(code, language);
  const rawOutput = await callWithFallback(MODELS.codeReview, messages, 1000);

  let result;
  try {
    result = parseJSON(rawOutput);
  } catch {
    result = {
      bugs: [], security_issues: [], optimizations: [], best_practices: [],
      quality_score: null, complexity: 'medium', summary: rawOutput.substring(0, 500)
    };
  }

  const review = await Review.create({ userId: req.user._id, code, language, result, rawOutput });
  res.status(201).json({ review });
};

exports.getHistory = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const [reviews, total] = await Promise.all([
    Review.find({ userId: req.user._id }).select('-rawOutput -code').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Review.countDocuments({ userId: req.user._id })
  ]);

  res.json({ reviews, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

exports.getReview = async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, userId: req.user._id });
  if (!review) return res.status(404).json({ message: 'Review not found' });
  res.json({ review });
};

exports.deleteReview = async (req, res) => {
  const review = await Review.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!review) return res.status(404).json({ message: 'Review not found' });
  res.json({ message: 'Review deleted' });
};
