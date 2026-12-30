const express = require('express');
const mongoose = require('mongoose');
const Application = require('../models/Application');
const Opportunity = require('../models/Opportunity');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_STATUSES = ['Submitted', 'Pending', 'Accepted', 'Rejected'];
const isValidHttpUrl = (value) => /^https?:\/\//i.test(value);

// POST submit an application (Candidate only)
router.post('/', protect, authorize('candidate'), async (req, res) => {
  try {
    const { opportunityId, applicantName, phone, resumeLink } = req.body;

    if (!mongoose.isValidObjectId(opportunityId)) {
      return res.status(400).json({ message: 'Invalid opportunity ID.' });
    }

    const opportunity = await Opportunity.findById(opportunityId);
    if (!opportunity) {
      return res.status(404).json({ message: 'This opportunity no longer exists.' });
    }

    const cleanName = (applicantName || req.user.name || '').trim();
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanResume = typeof resumeLink === 'string' ? resumeLink.trim() : '';

    if (!cleanName || !cleanPhone || !cleanResume) {
      return res.status(400).json({ message: 'Name, phone, and resume link are required.' });
    }
    if (!isValidHttpUrl(cleanResume)) {
      return res.status(400).json({ message: 'Resume link must start with http:// or https://' });
    }

    const existing = await Application.findOne({
      opportunityId,
      $or: [{ userId: req.user._id }, { email: req.user.email }],
    });
    if (existing) {
      return res.status(409).json({ message: 'You have already applied to this opportunity.' });
    }

    const application = await Application.create({
      opportunityId,
      userId: req.user._id,
      applicantName: cleanName,
      email: req.user.email,
      phone: cleanPhone,
      resumeLink: cleanResume,
      status: 'Submitted',
    });

    res.status(201).json({
      message: 'Application submitted successfully!',
      application,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// GET logged-in candidate's own applications
router.get('/mine', protect, authorize('candidate'), async (req, res) => {
  try {
    const applications = await Application.find({
      $or: [
        { userId: req.user._id },
        { userId: null, email: req.user.email },
        { userId: { $exists: false }, email: req.user.email },
      ],
    })
      .populate('opportunityId', 'title company domain location experience')
      .sort({ createdAt: -1 });

    res.json(applications);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET applicants for recruiter's own opportunities
router.get('/', protect, authorize('recruiter'), async (req, res) => {
  try {
    const myOpportunities = await Opportunity.find({ createdBy: req.user._id }).select('_id');
    const oppIds = myOpportunities.map((o) => o._id);

    const applications = await Application.find({
      opportunityId: { $in: oppIds },
    })
      .populate('opportunityId', 'title company domain location')
      .sort({ createdAt: -1 });

    res.json(applications);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH update application status (Recruiter owner only)
router.patch('/:id/status', protect, authorize('recruiter'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }

    const { status } = req.body;
    if (!ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const application = await Application.findById(req.params.id).populate('opportunityId');
    if (!application) {
      return res.status(404).json({ message: 'Application not found.' });
    }

    const ownerId = application.opportunityId?.createdBy;
    if (!ownerId || ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only update applicants for your own jobs.' });
    }

    application.status = status;
    await application.save();

    res.json(application);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;