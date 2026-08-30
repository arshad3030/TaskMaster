const request = require('supertest');
const app = require('../src/app');
const { registerUser } = require('./helpers');

describe('Teams', () => {
  test('creates a team with the creator as owner', async () => {
    const { token, user } = await registerUser();

    const res = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Engineering' });

    expect(res.status).toBe(201);
    expect(res.body.data.team.name).toBe('Engineering');
    expect(res.body.data.team.owner).toBe(user._id);
    expect(res.body.data.team.members).toHaveLength(1);
  });

  test('lets a second user join via invite code', async () => {
    const owner = await registerUser();
    const joiner = await registerUser();

    const team = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Design' });

    const { inviteCode } = team.body.data.team;

    const res = await request(app)
      .post('/api/teams/join')
      .set('Authorization', `Bearer ${joiner.token}`)
      .send({ inviteCode });

    expect(res.status).toBe(200);
    expect(res.body.data.team.members).toHaveLength(2);
  });

  test('rejects joining with an invalid invite code', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .post('/api/teams/join')
      .set('Authorization', `Bearer ${token}`)
      .send({ inviteCode: 'does-not-exist' });

    expect(res.status).toBe(404);
  });

  test('allows assigning a team task to a fellow team member', async () => {
    const owner = await registerUser();
    const member = await registerUser();

    const team = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Platform' });

    const { inviteCode, _id: teamId } = team.body.data.team;

    await request(app)
      .post('/api/teams/join')
      .set('Authorization', `Bearer ${member.token}`)
      .send({ inviteCode });

    const task = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Team task', team: teamId });

    const res = await request(app)
      .patch(`/api/tasks/${task.body.data.task._id}/assign`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ assignee: member.user._id });

    expect(res.status).toBe(200);
    expect(res.body.data.task.assignee).toBe(member.user._id);
  });

  test('rejects assigning a team task to a non-member', async () => {
    const owner = await registerUser();
    const outsider = await registerUser();

    const team = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Ops' });

    const task = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Team task', team: team.body.data.team._id });

    const res = await request(app)
      .patch(`/api/tasks/${task.body.data.task._id}/assign`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ assignee: outsider.user._id });

    expect(res.status).toBe(400);
  });

  test('prevents removing the team owner', async () => {
    const owner = await registerUser();

    const team = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Solo Team' });

    const res = await request(app)
      .delete(`/api/teams/${team.body.data.team._id}/members/${owner.user._id}`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(res.status).toBe(400);
  });
});
