import mongoose from 'mongoose';
import Goal from '../models/Goal.js';

const VALID_STATUSES = ['pending', 'in-progress', 'completed'];

const isValidObjectId = (val) =>
  (typeof val === 'string' || val instanceof mongoose.Types.ObjectId) &&
  mongoose.Types.ObjectId.isValid(val);

const parseDateInput = (value) => {
  if (
    value === undefined ||
    value === null ||
    value === '' ||
    (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date))
  ) {
    return null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/**
 * @desc    Get all active goals for a student
 * @route   GET /api/goals
 * @access  Private (Student)
 */
export const getGoals = async (req, res, next) => {
  try {
    const goals = await Goal.find({ studentId: req.user._id })
      .sort({ targetDate: 1 })
      .limit(100)
      .lean();
    res.json(goals);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new career action plan goal
 * @route   POST /api/goals
 * @access  Private (Student)
 */
export const createGoal = async (req, res, next) => {
  try {
    const { title, description, targetDate, status } = req.body || {};

    if (typeof title !== 'string' || !title.trim()) {
      res.status(400);
      throw new Error('Goal title is required');
    }
    const trimmedTitle = title.trim();
    if (trimmedTitle.length > 200) {
      res.status(400);
      throw new Error('Goal title cannot exceed 200 characters');
    }

    if (description !== undefined && description !== null && typeof description !== 'string') {
      res.status(400);
      throw new Error('Goal description must be a string');
    }
    const trimmedDescription =
      typeof description === 'string' ? description.trim().slice(0, 2000) : '';
    if (!trimmedDescription) {
      res.status(400);
      throw new Error('Goal description is required');
    }

    const parsedTargetDate = parseDateInput(targetDate);
    if (!parsedTargetDate) {
      res.status(400);
      throw new Error('A valid targetDate is required');
    }

    const payload = {
      studentId: req.user._id,
      title: trimmedTitle,
      description: trimmedDescription,
      targetDate: parsedTargetDate,
    };

    if (status !== undefined) {
      if (typeof status !== 'string' || !VALID_STATUSES.includes(status)) {
        res.status(400);
        throw new Error(`Status must be one of: ${VALID_STATUSES.join(', ')}`);
      }
      payload.status = status;
    }

    const goal = await Goal.create(payload);
    res.status(201).json(goal);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing goal's completion status or details
 * @route   PUT /api/goals/:id
 * @access  Private (Student)
 */
export const updateGoal = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Goal not found');
    }

    const body = req.body || {};
    const updates = {};

    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim()) {
        res.status(400);
        throw new Error('Goal title must be a non-empty string');
      }
      const trimmedTitle = body.title.trim();
      if (trimmedTitle.length > 200) {
        res.status(400);
        throw new Error('Goal title cannot exceed 200 characters');
      }
      updates.title = trimmedTitle;
    }

    if (body.targetDate !== undefined) {
      const parsedTargetDate = parseDateInput(body.targetDate);
      if (!parsedTargetDate) {
        res.status(400);
        throw new Error('targetDate must be a valid date');
      }
      updates.targetDate = parsedTargetDate;
    }

    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !VALID_STATUSES.includes(body.status)) {
        res.status(400);
        throw new Error(`Status must be one of: ${VALID_STATUSES.join(', ')}`);
      }
      updates.status = body.status;
    }

    if (body.description !== undefined) {
      if (typeof body.description !== 'string') {
        res.status(400);
        throw new Error('Goal description must be a string');
      }
      updates.description = body.description.trim().slice(0, 2000);
    }

    if (Object.keys(updates).length === 0) {
      const existingGoal = await Goal.findOne({
        _id: req.params.id,
        studentId: req.user._id,
      }).lean();

      if (!existingGoal) {
        res.status(404);
        throw new Error('Goal not found');
      }

      return res.json(existingGoal);
    }

    const goal = await Goal.findOneAndUpdate(
      { _id: req.params.id, studentId: req.user._id },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!goal) {
      res.status(404);
      throw new Error('Goal not found');
    }

    res.json(goal);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a goal
 * @route   DELETE /api/goals/:id
 * @access  Private (Student)
 */
export const deleteGoal = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Goal not found');
    }

    const goal = await Goal.findOneAndDelete({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!goal) {
      res.status(404);
      throw new Error('Goal not found');
    }

    res.json({ message: 'Goal removed successfully' });
  } catch (error) {
    next(error);
  }
};
