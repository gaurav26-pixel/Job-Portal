const express = require('express');
const mongoose = require('mongoose');
const Opportunity = require('../models/Opportunity');
const Application = require('../models/Application');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const isValidHttpUrl = (value) => /^https?:\/\//i.test(value);
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET all opportunities (public, with optional ?search= and ?domain=)
router.get('/', async (req, res) => {
  try {
    const { search, domain } = req.query;
    const filter = {};

    if (domain && domain !== 'All') {
      filter.domain = domain;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const safe = escapeRegex(search.trim());
      filter.$or = [
        { title: { $regex: safe, $options: 'i' } },
        { company: { $regex: safe, $options: 'i' } },
        { location: { $regex: safe, $options: 'i' } },
      ];
    }

    const opportunities = await Opportunity.find(filter).sort({ createdAt: -1 });
    res.json(opportunities);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET recruiter's own opportunities (protected - must stay before /:id)
router.get('/mine', protect, authorize('recruiter'), async (req, res) => {
  try {
    const opportunities = await Opportunity.find({ createdBy: req.user._id }).sort({
      createdAt: -1,
    });
    res.json(opportunities);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET single opportunity by ID (public)
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid opportunity ID.' });
    }
    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: 'Opportunity not found' });
    res.json(opportunity);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST add new opportunity (Recruiter only)
router.post('/', protect, authorize('recruiter'), async (req, res) => {
  try {
    const {
      title,
      company,
      domain,
      location,
      experience,
      description,
      applicationLink,
    } = req.body;

    const cleanCompany = (company || req.user.companyName || '').trim();
    const cleanLink = typeof applicationLink === 'string' ? applicationLink.trim() : '';

    if (!title?.trim() || !cleanCompany || !domain?.trim() || !location?.trim() || !description?.trim()) {
      return res.status(400).json({ message: 'Please fill all required job fields.' });
    }
    if (cleanLink && !isValidHttpUrl(cleanLink)) {
      return res.status(400).json({ message: 'Application link must start with http:// or https://' });
    }

    const saved = await Opportunity.create({
      title: title.trim(),
      company: cleanCompany,
      domain: domain.trim(),
      location: location.trim(),
      experience: (experience || 'Fresher').trim(),
      description: description.trim(),
      applicationLink: cleanLink,
      createdBy: req.user._id,
    });

    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT edit opportunity (Recruiter owner only)
router.put('/:id', protect, authorize('recruiter'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid opportunity ID.' });
    }

    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: 'Opportunity not found' });

    if (!opportunity.createdBy || opportunity.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only edit jobs created by your account.' });
    }

    const allowedFields = [
      'title',
      'company',
      'domain',
      'location',
      'experience',
      'description',
      'applicationLink',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (typeof req.body[field] === 'string') {
        updates[field] = req.body[field].trim();
      }
    }

    if (updates.applicationLink && !isValidHttpUrl(updates.applicationLink)) {
      return res.status(400).json({ message: 'Application link must start with http:// or https://' });
    }

    const updated = await Opportunity.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE opportunity (Recruiter owner only)
router.delete('/:id', protect, authorize('recruiter'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid opportunity ID.' });
    }

    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: 'Opportunity not found' });

    if (!opportunity.createdBy || opportunity.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete jobs created by your account.' });
    }

    await Opportunity.findByIdAndDelete(opportunity._id);
    await Application.deleteMany({ opportunityId: opportunity._id });

    res.json({ message: 'Opportunity deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;