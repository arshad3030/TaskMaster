const request = require('supertest');
const app = require('../src/app');

const credentials = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'password123',
};

describe('Auth', () => {
  test('registers a new user', async () => {
    const res = await request(app).post('/api/auth/register').send(credentials);

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe(credentials.email);
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('rejects registration with a duplicate email', async () => {
    await request(app).post('/api/auth/register').send(credentials);
    const res = await request(app).post('/api/auth/register').send(credentials);

    expect(res.status).toBe(409);
  });

  test('rejects registration with invalid input', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
  });

  test('logs in with correct credentials', async () => {
    await request(app).post('/api/auth/register').send(credentials);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('rejects login with wrong password', async () => {
    await request(app).post('/api/auth/register').send(credentials);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'wrongpassword' });

    expect(res.status).toBe(401);
  });

  test('returns the current user profile', async () => {
    const register = await request(app).post('/api/auth/register').send(credentials);
    const { token } = register.body.data;

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(credentials.email);
  });

  test('rejects profile access without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('updates the current user profile', async () => {
    const register = await request(app).post('/api/auth/register').send(credentials);
    const { token } = register.body.data;

    const res = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ bio: 'Mathematician and writer' });

    expect(res.status).toBe(200);
    expect(res.body.data.user.bio).toBe('Mathematician and writer');
  });

  test('logs out successfully', async () => {
    const register = await request(app).post('/api/auth/register').send(credentials);
    const { token } = register.body.data;

    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
