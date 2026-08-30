const Team = require('../models/Team');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');

const createTeam = catchAsync(async (req, res) => {
  const { name, description } = req.body;

  const team = await Team.create({
    name,
    description,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'owner' }],
  });

  res.status(201).json({ success: true, data: { team } });
});

const listMyTeams = catchAsync(async (req, res) => {
  const teams = await Team.find({ 'members.user': req.user._id })
    .populate('owner', 'name email')
    .populate('members.user', 'name email');

  res.status(200).json({ success: true, data: { teams } });
});

const getTeam = catchAsync(async (req, res) => {
  const team = await Team.findById(req.params.id)
    .populate('owner', 'name email')
    .populate('members.user', 'name email');

  if (!team) throw new ApiError(404, 'Team not found');
  if (!team.isMember(req.user._id)) {
    throw new ApiError(403, 'You are not a member of this team');
  }

  res.status(200).json({ success: true, data: { team } });
});

const joinTeam = catchAsync(async (req, res) => {
  const { inviteCode } = req.body;

  const team = await Team.findOne({ inviteCode });
  if (!team) throw new ApiError(404, 'Invalid invite code');

  if (team.isMember(req.user._id)) {
    throw new ApiError(409, 'You are already a member of this team');
  }

  team.members.push({ user: req.user._id, role: 'member' });
  await team.save();

  res.status(200).json({ success: true, data: { team } });
});

const inviteMember = catchAsync(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw new ApiError(404, 'Team not found');

  const role = team.roleOf(req.user._id);
  if (role !== 'owner' && role !== 'admin') {
    throw new ApiError(403, 'Only team owners/admins can invite members');
  }

  res.status(200).json({
    success: true,
    data: { inviteCode: team.inviteCode },
    message: 'Share this invite code with the person you want to add',
  });
});

const removeMember = catchAsync(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw new ApiError(404, 'Team not found');

  const role = team.roleOf(req.user._id);
  if (role !== 'owner' && role !== 'admin') {
    throw new ApiError(403, 'Only team owners/admins can remove members');
  }

  const { userId } = req.params;
  if (team.owner.toString() === userId) {
    throw new ApiError(400, 'Cannot remove the team owner');
  }

  team.members = team.members.filter((m) => m.user.toString() !== userId);
  await team.save();

  res.status(200).json({ success: true, data: { team } });
});

module.exports = {
  createTeam,
  listMyTeams,
  getTeam,
  joinTeam,
  inviteMember,
  removeMember,
};
