const Plan = require('../models/Plan');
const { callWithFallback, buildPlannerMessages, parseJSON, MODELS } = require('../services/hfService');

exports.createPlan = async (req, res) => {
  const { prompt } = req.body;
  if (!prompt || prompt.trim().length < 10)
    return res.status(400).json({ message: 'Please describe your project' });

  const messages = buildPlannerMessages(prompt);
  const rawOutput = await callWithFallback(MODELS.planner, messages, 2000);

  let result;
  try {
    result = parseJSON(rawOutput);
  } catch {
    result = {
      projectName: 'Project Plan', description: rawOutput.substring(0, 300),
      architecture: '', techStack: { frontend: [], backend: [], database: [], devops: [] },
      folderStructure: '', dbSchema: '', apiPlan: [], frontendPages: [], deploymentSteps: [], timeline: []
    };
  }

  const plan = await Plan.create({ userId: req.user._id, prompt, result, rawOutput });
  res.status(201).json({ plan });
};

exports.getHistory = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const [plans, total] = await Promise.all([
    Plan.find({ userId: req.user._id }).select('-rawOutput').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Plan.countDocuments({ userId: req.user._id })
  ]);

  res.json({ plans, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

exports.getPlan = async (req, res) => {
  const plan = await Plan.findOne({ _id: req.params.id, userId: req.user._id });
  if (!plan) return res.status(404).json({ message: 'Plan not found' });
  res.json({ plan });
};

exports.deletePlan = async (req, res) => {
  const plan = await Plan.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!plan) return res.status(404).json({ message: 'Plan not found' });
  res.json({ message: 'Plan deleted' });
};
