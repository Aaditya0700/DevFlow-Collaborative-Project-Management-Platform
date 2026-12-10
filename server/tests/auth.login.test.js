import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://user:pass@localhost:5432/devflow_test?schema=public';
process.env.JWT_SECRET = process.env.JWT_SECRET || '9f8e7d6c5b4a39281726354453627180abcdef1234567890';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const { default: request } = await import('supertest');
const { default: app } = await import('../src/app.js');
const { prisma } = await import('../src/config/database.js');
const { env } = await import('../src/config/env.js');

const validUser = {
  id: 'user-123',
  name: 'Student User',
  email: 'student@example.com',
  passwordHash: bcrypt.hashSync('correct-password', 10),
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z')
};

const originalFindUnique = prisma.user.findUnique;

function mockFindUnique(result) {
  const calls = [];
  prisma.user.findUnique = async (...args) => {
    calls.push(args);
    return result;
  };
  return {
    get calls() {
      return calls;
    },
    mock: {
      get calls() {
        return calls.map((args) => ({ arguments: args }));
      }
    },
    restore() {
      prisma.user.findUnique = originalFindUnique;
    }
  };
}

function mockFindUniqueError(error) {
  prisma.user.findUnique = async () => {
    throw error;
  };
}

beforeEach(() => {
  prisma.user.findUnique = originalFindUnique;
});

afterEach(() => {
  prisma.user.findUnique = originalFindUnique;
});

test('POST /api/v1/auth/login logs in a user with valid credentials', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student@example.com', password: 'correct-password' });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.message, 'Login successful');
  assert.equal(typeof res.body.data.token, 'string');
  assert.deepEqual(res.body.data.user, {
    id: validUser.id,
    name: validUser.name,
    email: validUser.email
  });
  assert.equal('passwordHash' in res.body.data.user, false);
  assert.equal(findUniqueMock.mock.calls.length, 1);
  assert.deepEqual(findUniqueMock.mock.calls[0].arguments[0], {
    where: { email: 'student@example.com' }
  });
});

test('POST /api/v1/auth/login returns a signed JWT with expected identity and expiry', async () => {
  mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student@example.com', password: 'correct-password' });

  assert.equal(res.status, 200);
  const token = res.body.data.token;
  const decoded = jwt.verify(token, env.jwtSecret);

  assert.equal(decoded.sub, validUser.id);
  assert.equal(decoded.email, undefined);
  assert.equal(decoded.name, undefined);
  assert.equal(decoded.passwordHash, undefined);
  assert.equal(typeof decoded.iat, 'number');
  assert.equal(typeof decoded.exp, 'number');
  assert.equal(decoded.exp - decoded.iat, 3600);
});

test('POST /api/v1/auth/login normalizes email before lookup', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: '  STUDENT@EXAMPLE.COM  ', password: 'correct-password' });

  assert.equal(res.status, 200);
  assert.deepEqual(findUniqueMock.mock.calls[0].arguments[0], {
    where: { email: 'student@example.com' }
  });
});

test('POST /api/v1/auth/login rejects unknown email with generic 401', async () => {
  mockFindUnique(null);

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'missing@example.com', password: 'correct-password' });

  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, 'Invalid email or password');
  assert.equal(res.body.data, undefined);
});

test('POST /api/v1/auth/login rejects incorrect password with generic 401', async () => {
  mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student@example.com', password: 'wrong-password' });

  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
  assert.equal(res.body.message, 'Invalid email or password');
  assert.equal(res.body.data, undefined);
});

test('POST /api/v1/auth/login returns 400 when email is missing', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ password: 'correct-password' });

  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { success: false, message: 'Validation failed' });
  assert.equal(findUniqueMock.mock.calls.length, 0);
});

test('POST /api/v1/auth/login returns 400 when password is missing', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student@example.com' });

  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { success: false, message: 'Validation failed' });
  assert.equal(findUniqueMock.mock.calls.length, 0);
});

test('POST /api/v1/auth/login returns 400 for invalid email format', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'not-an-email', password: 'correct-password' });

  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { success: false, message: 'Validation failed' });
  assert.equal(findUniqueMock.mock.calls.length, 0);
});

test('POST /api/v1/auth/login returns 400 for malformed JSON body', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .set('Content-Type', 'application/json')
    .send('{"email": "student@example.com",');

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(typeof res.body.message, 'string');
  assert.equal(findUniqueMock.mock.calls.length, 0);
});

test('POST /api/v1/auth/login returns 400 when body is not an object', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send(['bad']);

  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { success: false, message: 'Validation failed' });
  assert.equal(findUniqueMock.mock.calls.length, 0);
});

test('POST /api/v1/auth/login does not expose password hash in token or response', async () => {
  mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student@example.com', password: 'correct-password' });

  assert.equal(res.status, 200);
  const body = JSON.stringify(res.body);
  assert.equal(body.includes(validUser.passwordHash), false);
  assert.equal(body.includes('passwordHash'), false);

  const decoded = jwt.decode(res.body.data.token);
  assert.equal(decoded.passwordHash, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(decoded, 'passwordHash'), false);
});

test('POST /api/v1/auth/login handles unexpected database errors safely', async () => {
  const err = new Error('db connection failed');
  err.code = 'P1001';
  mockFindUniqueError(err);

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student@example.com', password: 'correct-password' });

  assert.equal(res.status, 500);
  assert.equal(res.body.success, false);
  assert.equal(typeof res.body.message, 'string');
  const body = JSON.stringify(res.body);
  assert.equal(body.includes(process.env.JWT_SECRET), false);
  assert.equal(body.includes('correct-password'), false);
});

test('POST /api/v1/auth/login rejects empty password', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'student@example.com', password: '' });

  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { success: false, message: 'Validation failed' });
  assert.equal(findUniqueMock.mock.calls.length, 0);
});

test('POST /api/v1/auth/login rejects non-string credentials', async () => {
  const findUniqueMock = mockFindUnique({ ...validUser });

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: { $gt: '' }, password: { $gt: '' } });

  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { success: false, message: 'Validation failed' });
  assert.equal(findUniqueMock.mock.calls.length, 0);
});
