const request = require('supertest');
const app = require('../src/app');
const { registerUser } = require('./helpers');

describe('Tasks', () => {
  test('creates a task for the authenticated user', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Write report', description: 'Q3 summary', priority: 'high' });

    expect(res.status).toBe(201);
    expect(res.body.data.task.title).toBe('Write report');
    expect(res.body.data.task.status).toBe('open');
  });

  test('rejects task creation without a title', async () => {
    const { token } = await registerUser();

    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'no title here' });

    expect(res.status).toBe(400);
  });

  test('rejects task creation without authentication', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Nope' });
    expect(res.status).toBe(401);
  });

  test('lists only tasks the user created or is assigned to', async () => {
    const owner = await registerUser();
    const stranger = await registerUser();

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Owner task' });

    const res = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${stranger.token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toHaveLength(0);
  });

  test('filters tasks by status', async () => {
    const { token } = await registerUser();

    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Finish me' });

    await request(app)
      .patch(`/api/tasks/${created.body.data.task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Still open' });

    const res = await request(app)
      .get('/api/tasks?status=completed')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toHaveLength(1);
    expect(res.body.data.tasks[0].title).toBe('Finish me');
  });

  test('searches tasks by title text', async () => {
    const { token } = await registerUser();

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Deploy backend service' });

    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Buy groceries' });

    const res = await request(app)
      .get('/api/tasks?search=backend')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toHaveLength(1);
    expect(res.body.data.tasks[0].title).toBe('Deploy backend service');
  });

  test('marks a task as completed', async () => {
    const { token } = await registerUser();

    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Ship feature' });

    const res = await request(app)
      .patch(`/api/tasks/${created.body.data.task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });

    expect(res.status).toBe(200);
    expect(res.body.data.task.status).toBe('completed');
  });

  test('prevents a non-owner, non-assignee from accessing a task', async () => {
    const owner = await registerUser();
    const stranger = await registerUser();

    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Private task' });

    const res = await request(app)
      .get(`/api/tasks/${created.body.data.task._id}`)
      .set('Authorization', `Bearer ${stranger.token}`);

    expect(res.status).toBe(403);
  });

  test('adds a comment to a task', async () => {
    const { token } = await registerUser();

    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Discuss design' });

    const res = await request(app)
      .post(`/api/tasks/${created.body.data.task._id}/comments`)
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'Looks good to me' });

    expect(res.status).toBe(201);
    expect(res.body.data.comments).toHaveLength(1);
    expect(res.body.data.comments[0].text).toBe('Looks good to me');
  });

  test('only the creator can delete a task', async () => {
    const owner = await registerUser();
    const other = await registerUser();

    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Delete candidate' });

    const forbidden = await request(app)
      .delete(`/api/tasks/${created.body.data.task._id}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(forbidden.status).toBe(403);

    const res = await request(app)
      .delete(`/api/tasks/${created.body.data.task._id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(res.status).toBe(204);
  });
});
