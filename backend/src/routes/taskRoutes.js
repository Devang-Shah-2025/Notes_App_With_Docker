import express from 'express';
import mongoose from 'mongoose';
import Task from '../models/Task.js';

const router = express.Router();

function parseTags(tags) {
  if (Array.isArray(tags)) {
    return tags.map((tag) => String(tag).trim()).filter(Boolean);
  }

  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  return [];
}

function parseDueDate(dueDate) {
  if (!dueDate) {
    return null;
  }

  const parsed = new Date(dueDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeTask(body) {
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const status = ['idea', 'active', 'done'].includes(body.status) ? body.status : 'idea';
  const priority = ['low', 'medium', 'high'].includes(body.priority) ? body.priority : 'medium';
  const tags = parseTags(body.tags);
  const dueDate = parseDueDate(body.dueDate);
  const favorite = Boolean(body.favorite);

  return {
    title,
    description,
    status,
    priority,
    tags,
    dueDate,
    favorite,
    completedAt: status === 'done' ? new Date() : null
  };
}

router.get('/', async (req, res, next) => {
  try {
    const filter = {};

    if (req.query.status && ['idea', 'active', 'done'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    if (req.query.priority && ['low', 'medium', 'high'].includes(req.query.priority)) {
      filter.priority = req.query.priority;
    }

    if (req.query.favorite === 'true') {
      filter.favorite = true;
    }

    if (req.query.search) {
      const search = String(req.query.search).trim();
      if (search) {
        filter.$or = [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { tags: { $elemMatch: { $regex: search, $options: 'i' } } }
        ];
      }
    }

    const tasks = await Task.find(filter).sort({ favorite: -1, status: 1, dueDate: 1, createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const payload = normalizeTask(req.body);

    if (!payload.title) {
      return res.status(400).json({ message: 'Task title is required.' });
    }

    const created = await Task.create(payload);
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task id.' });
    }

    const existing = await Task.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    const nextData = normalizeTask({
      title: req.body.title ?? existing.title,
      description: req.body.description ?? existing.description,
      status: req.body.status ?? existing.status,
      priority: req.body.priority ?? existing.priority,
      tags: req.body.tags ?? existing.tags,
      dueDate: req.body.dueDate ?? existing.dueDate,
      favorite: req.body.favorite ?? existing.favorite
    });

    if (!nextData.title) {
      return res.status(400).json({ message: 'Task title is required.' });
    }

    const updated = await Task.findByIdAndUpdate(req.params.id, nextData, {
      new: true,
      runValidators: true
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task id.' });
    }

    const deleted = await Task.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.get('/summary', async (req, res, next) => {
  try {
    const [total, active, idea, done, urgent, favorites] = await Promise.all([
      Task.countDocuments(),
      Task.countDocuments({ status: 'active' }),
      Task.countDocuments({ status: 'idea' }),
      Task.countDocuments({ status: 'done' }),
      Task.countDocuments({ priority: 'high' }),
      Task.countDocuments({ favorite: true })
    ]);

    res.json({ total, active, idea, done, urgent, favorites });
  } catch (error) {
    next(error);
  }
});

export default router;
