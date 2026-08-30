const express = require('express');
const { body } = require('express-validator');
const teamController = require('../controllers/teamController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [body('name').trim().notEmpty().withMessage('Team name is required')],
  validate,
  teamController.createTeam
);

router.get('/', teamController.listMyTeams);

router.post(
  '/join',
  [body('inviteCode').trim().notEmpty().withMessage('Invite code is required')],
  validate,
  teamController.joinTeam
);

router.get('/:id', teamController.getTeam);
router.get('/:id/invite', teamController.inviteMember);
router.delete('/:id/members/:userId', teamController.removeMember);

module.exports = router;
