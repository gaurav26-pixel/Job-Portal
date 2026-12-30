const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema(
  {
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    applicantName: {
      type: String,
      required: [true, 'Applicant name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone is required'],
      trim: true,
    },
    resumeLink: {
      type: String,
      required: [true, 'Resume link is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['Submitted', 'Pending', 'Accepted', 'Rejected'],
      default: 'Submitted',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Application', applicationSchema);