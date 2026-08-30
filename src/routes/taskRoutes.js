const express = require('express');
const { body } = require('express-validator');
const taskController = require('../controllers/taskController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('dueDate').optional().isISO8601().withMessage('dueDate must be a valid date'),
    body('priority').optional().isIn(['low', 'medium', 'high']),
    body('team').optional().isMongoId().withMessage('Invalid team id'),
    body('assignee').optional().isMongoId().withMessage('Invalid assignee id'),
  ],
  validate,
  taskController.createTask
);

router.get('/', taskController.listTasks);

router.get('/:id', taskController.getTask);

router.patch(
  '/:id',
  [
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('status').optional().isIn(['open', 'in_progress', 'completed']),
    body('priority').optional().isIn(['low', 'medium', 'high']),
    body('dueDate').optional().isISO8601().withMessage('dueDate must be a valid date'),
    body('assignee').optional().isMongoId().withMessage('Invalid assignee id'),
  ],
  validate,
  taskController.updateTask
);

router.delete('/:id', taskController.deleteTask);

router.patch(
  '/:id/assign',
  [body('assignee').isMongoId().withMessage('A valid assignee id is required')],
  validate,
  taskController.assignTask
);

router.post(
  '/:id/comments',
  [body('text').trim().notEmpty().withMessage('Comment text is required')],
  validate,
  taskController.addComment
);

router.post('/:id/attachments', upload.single('file'), taskController.addAttachment);

router.get('/:id/attachments/:attachmentId', taskController.downloadAttachment);

module.exports = router;
