const fs = require('fs');
const path = require('path');
const Task = require('../models/Task');
const Team = require('../models/Team');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');

async function assertTeamMembership(teamId, userId) {
  const team = await Team.findById(teamId);
  if (!team) throw new ApiError(404, 'Team not found');
  if (!team.isMember(userId)) {
    throw new ApiError(403, 'You are not a member of this team');
  }
  return team;
}

function canAccessTask(task, userId) {
  const uid = userId.toString();
  if (task.createdBy.toString() === uid) return true;
  if (task.assignee && task.assignee.toString() === uid) return true;
  return false;
}

const createTask = catchAsync(async (req, res) => {
  const { title, description, dueDate, priority, team, assignee } = req.body;

  if (team) {
    await assertTeamMembership(team, req.user._id);
  }

  if (assignee && team) {
    const teamDoc = await Team.findById(team);
    if (!teamDoc.isMember(assignee)) {
      throw new ApiError(400, 'Assignee must be a member of the team');
    }
  }

  const task = await Task.create({
    title,
    description,
    dueDate,
    priority,
    team: team || null,
    assignee: assignee || null,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, data: { task } });
});

const listTasks = catchAsync(async (req, res) => {
  const { status, priority, team, assignee, search, sortBy, order, page, limit } = req.query;

  const filter = {
    $or: [{ createdBy: req.user._id }, { assignee: req.user._id }],
  };

  if (team) {
    await assertTeamMembership(team, req.user._id);
    filter.$or = undefined;
    filter.team = team;
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee) filter.assignee = assignee;

  if (search) {
    filter.$text = { $search: search };
  }

  Object.keys(filter).forEach((key) => filter[key] === undefined && delete filter[key]);

  const sortField = ['title', 'dueDate', 'status', 'priority', 'createdAt'].includes(sortBy)
    ? sortBy
    : 'createdAt';
  const sortOrder = order === 'asc' ? 1 : -1;

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort({ [sortField]: sortOrder })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .populate('assignee', 'name email')
      .populate('createdBy', 'name email')
      .populate('team', 'name'),
    Task.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: { tasks },
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  });
});

const getTask = catchAsync(async (req, res) => {
  const task = await Task.findById(req.params.id)
    .populate('assignee', 'name email')
    .populate('createdBy', 'name email')
    .populate('team', 'name members')
    .populate('comments.author', 'name email')
    .populate('attachments.uploadedBy', 'name email');

  if (!task) throw new ApiError(404, 'Task not found');

  if (task.team) {
    await assertTeamMembership(task.team._id, req.user._id);
  } else if (!canAccessTask(task, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  res.status(200).json({ success: true, data: { task } });
});

const updateTask = catchAsync(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');

  if (task.team) {
    await assertTeamMembership(task.team, req.user._id);
  } else if (!canAccessTask(task, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  const allowedFields = ['title', 'description', 'dueDate', 'status', 'priority', 'assignee'];
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) task[field] = req.body[field];
  });

  await task.save();
  res.status(200).json({ success: true, data: { task } });
});

const deleteTask = catchAsync(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');

  if (task.createdBy.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Only the task creator can delete this task');
  }

  task.attachments.forEach((att) => {
    fs.unlink(att.path, () => {});
  });

  await task.deleteOne();
  res.status(204).json({ success: true, data: null });
});

const assignTask = catchAsync(async (req, res) => {
  const { assignee } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');

  if (task.team) {
    const team = await assertTeamMembership(task.team, req.user._id);
    if (!team.isMember(assignee)) {
      throw new ApiError(400, 'Assignee must be a member of the team');
    }
  } else if (!canAccessTask(task, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  task.assignee = assignee;
  await task.save();

  res.status(200).json({ success: true, data: { task } });
});

const addComment = catchAsync(async (req, res) => {
  const { text } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');

  if (task.team) {
    await assertTeamMembership(task.team, req.user._id);
  } else if (!canAccessTask(task, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  task.comments.push({ author: req.user._id, text });
  await task.save();
  await task.populate('comments.author', 'name email');

  res.status(201).json({ success: true, data: { comments: task.comments } });
});

const addAttachment = catchAsync(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');

  if (task.team) {
    await assertTeamMembership(task.team, req.user._id);
  } else if (!canAccessTask(task, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  if (!req.file) throw new ApiError(400, 'No file uploaded');

  task.attachments.push({
    uploadedBy: req.user._id,
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    path: req.file.path,
  });

  await task.save();
  await task.populate('attachments.uploadedBy', 'name email');

  res.status(201).json({ success: true, data: { attachments: task.attachments } });
});

const downloadAttachment = catchAsync(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');

  if (task.team) {
    await assertTeamMembership(task.team, req.user._id);
  } else if (!canAccessTask(task, req.user._id)) {
    throw new ApiError(403, 'You do not have access to this task');
  }

  const attachment = task.attachments.id(req.params.attachmentId);
  if (!attachment) throw new ApiError(404, 'Attachment not found');

  const absolutePath = path.resolve(attachment.path);
  res.download(absolutePath, attachment.originalName);
});

module.exports = {
  createTask,
  listTasks,
  getTask,
  updateTask,
  deleteTask,
  assignTask,
  addComment,
  addAttachment,
  downloadAttachment,
};
