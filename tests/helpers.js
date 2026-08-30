const request = require('supertest');
const app = require('../src/app');

async function registerUser(overrides = {}) {
  const payload = {
    name: 'Test User',
    email: `user${Date.now()}${Math.random()}@example.com`,
    password: 'password123',
    ...overrides,
  };

  const res = await request(app).post('/api/auth/register').send(payload);
  return { user: res.body.data.user, token: res.body.data.token };
}

module.exports = { registerUser };
