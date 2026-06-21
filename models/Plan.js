const mongoose = require('mongoose');

const planSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  prompt: { type: String, required: true },
  result: {
    projectName: { type: String },
    description: { type: String },
    architecture: { type: String },
    techStack: {
      frontend: [String],
      backend: [String],
      database: [String],
      devops: [String]
    },
    folderStructure: { type: String },
    dbSchema: { type: String },
    apiPlan: [{ method: String, endpoint: String, description: String }],
    frontendPages: [{ name: String, description: String }],
    deploymentSteps: [{ type: String }],
    timeline: [{ week: String, tasks: [String] }]
  },
  rawOutput: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Plan', planSchema);
