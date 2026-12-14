import { Router } from 'express';
import mongoose from 'mongoose';
import Incident from '../models/Incident.js';

const router = Router();
const statuses = ['Open', 'Investigating', 'Resolved'];
const severities = ['Low', 'Medium', 'High', 'Critical'];

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (typeof req.query.status === 'string' && statuses.includes(req.query.status)) filter.status = req.query.status;
    if (typeof req.query.severity === 'string' && severities.includes(req.query.severity)) filter.severity = req.query.severity;
    const incidents = await Incident.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ incidents });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ message: 'Invalid incident payload.' });
    }
    const { title, service, severity = 'Medium', description = '', assignee = 'Unassigned' } = req.body;
    if (typeof title !== 'string' || !title.trim() || typeof service !== 'string' || !service.trim()) {
      return res.status(400).json({ message: 'Incident title and service are required.' });
    }
    if (typeof severity !== 'string' || !severities.includes(severity)) {
      return res.status(400).json({ message: 'Choose a valid severity.' });
    }
    if (description !== undefined && typeof description !== 'string') {
      return res.status(400).json({ message: 'Description must be plain text.' });
    }
    if (assignee !== undefined && typeof assignee !== 'string') {
      return res.status(400).json({ message: 'Assignee must be plain text.' });
    }

    const cleanAssignee = typeof assignee === 'string' && assignee.trim() ? assignee.trim() : 'Unassigned';
    const incident = await Incident.create({
      title,
      service,
      severity,
      description,
      assignee: cleanAssignee,
      notes: [
        {
          author: 'SignalDesk',
          kind: 'system',
          message: `Incident logged with ${severity} severity (${cleanAssignee}).`
        }
      ]
    });
    return res.status(201).json({ incident });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid incident ID.' });
    if (!isPlainObject(req.body)) return res.status(400).json({ message: 'Invalid incident payload.' });

    const updates = {};
    if (req.body.title !== undefined) {
      if (typeof req.body.title !== 'string' || !req.body.title.trim()) {
        return res.status(400).json({ message: 'Incident title is required.' });
      }
      updates.title = req.body.title;
    }
    if (req.body.service !== undefined) {
      if (typeof req.body.service !== 'string' || !req.body.service.trim()) {
        return res.status(400).json({ message: 'Affected service is required.' });
      }
      updates.service = req.body.service;
    }
    if (req.body.severity !== undefined) {
      if (typeof req.body.severity !== 'string' || !severities.includes(req.body.severity)) {
        return res.status(400).json({ message: 'Choose a valid severity.' });
      }
      updates.severity = req.body.severity;
    }
    if (req.body.status !== undefined) {
      if (typeof req.body.status !== 'string' || !statuses.includes(req.body.status)) {
        return res.status(400).json({ message: 'Choose a valid status.' });
      }
      updates.status = req.body.status;
    }
    if (req.body.assignee !== undefined) {
      if (typeof req.body.assignee !== 'string') {
        return res.status(400).json({ message: 'Assignee must be plain text.' });
      }
      updates.assignee = req.body.assignee.trim() || 'Unassigned';
    }
    if (req.body.description !== undefined) {
      if (typeof req.body.description !== 'string') {
        return res.status(400).json({ message: 'Description must be plain text.' });
      }
      updates.description = req.body.description;
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Provide at least one field to update.' });
    }

    const updateQuery = updates.status
      ? {
          $set: updates,
          $push: {
            notes: {
              author: 'SignalDesk',
              kind: 'system',
              message: `Status updated to ${updates.status}.`
            }
          }
        }
      : { $set: updates };

    const incident = await Incident.findByIdAndUpdate(id, updateQuery, { new: true, runValidators: true });
    if (!incident) return res.status(404).json({ message: 'Incident not found.' });
    return res.json({ incident });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid incident ID.' });
    if (!isPlainObject(req.body)) return res.status(400).json({ message: 'Choose a valid status.' });
    const { status } = req.body;
    if (typeof status !== 'string' || !statuses.includes(status)) {
      return res.status(400).json({ message: 'Choose a valid status.' });
    }
    const incident = await Incident.findByIdAndUpdate(
      id,
      {
        $set: { status },
        $push: {
          notes: {
            author: 'SignalDesk',
            kind: 'system',
            message: `Status updated to ${status}.`
          }
        }
      },
      { new: true, runValidators: true }
    );
    if (!incident) return res.status(404).json({ message: 'Incident not found.' });
    return res.json({ incident });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/notes', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid incident ID.' });
    if (!isPlainObject(req.body)) return res.status(400).json({ message: 'Invalid note payload.' });

    const { message, author = 'Responder' } = req.body;
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ message: 'Note message is required.' });
    }
    if (author !== undefined && typeof author !== 'string') {
      return res.status(400).json({ message: 'Author must be plain text.' });
    }

    const cleanAuthor = typeof author === 'string' && author.trim() ? author.trim() : 'Responder';
    const incident = await Incident.findByIdAndUpdate(
      id,
      {
        $push: {
          notes: {
            author: cleanAuthor,
            kind: 'note',
            message: message.trim()
          }
        }
      },
      { new: true, runValidators: true }
    );
    if (!incident) return res.status(404).json({ message: 'Incident not found.' });
    return res.status(201).json({ incident });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid incident ID.' });
    const incident = await Incident.findByIdAndDelete(id);
    if (!incident) return res.status(404).json({ message: 'Incident not found.' });
    return res.json({ message: 'Incident deleted.', id });
  } catch (error) {
    next(error);
  }
});

export default router;
