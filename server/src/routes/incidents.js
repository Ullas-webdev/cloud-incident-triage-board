import { Router } from 'express';
import mongoose from 'mongoose';
import Incident from '../models/Incident.js';

const router = Router();
const statuses = ['Open', 'Investigating', 'Resolved'];
const severities = ['Low', 'Medium', 'High', 'Critical'];

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && statuses.includes(req.query.status)) filter.status = req.query.status;
    if (req.query.severity && severities.includes(req.query.severity)) filter.severity = req.query.severity;
    const incidents = await Incident.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ incidents });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, service, severity = 'Medium', description = '' } = req.body;
    if (!title?.trim() || !service?.trim()) {
      return res.status(400).json({ message: 'Incident title and service are required.' });
    }
    if (!severities.includes(severity)) {
      return res.status(400).json({ message: 'Choose a valid severity.' });
    }
    const incident = await Incident.create({ title, service, severity, description });
    return res.status(201).json({ incident });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid incident ID.' });
    if (!statuses.includes(status)) return res.status(400).json({ message: 'Choose a valid status.' });
    const incident = await Incident.findByIdAndUpdate(id, { status }, { new: true, runValidators: true });
    if (!incident) return res.status(404).json({ message: 'Incident not found.' });
    return res.json({ incident });
  } catch (error) {
    next(error);
  }
});

export default router;
