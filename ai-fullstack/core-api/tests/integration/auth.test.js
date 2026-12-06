const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const createApp = require('../../src/app');
const { env } = require('../../src/config/env');

describe('Integration (W8) — Autentikasi JWT & Keamanan Dasar', () => {
  const coordinatorId = '11111111-1111-4111-8111-111111111111';
  const plainPassword = 'PasswordKoordinator123!';
  let passwordHash;
  let mockUser;
  let userRepository;
  let app;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash(plainPassword, 10);
  });

  beforeEach(() => {
    mockUser = {
      id: coordinatorId,
      username: 'koordinator',
      password_hash: passwordHash,
      display_name: 'Koordinator AGS',
      created_at: '2026-12-06T00:00:00.000Z',
    };

    userRepository = {
      findByUsername: jest.fn(async (username) =>
        username === mockUser.username ? mockUser : null
      ),
      findById: jest.fn(async (id) =>
        id === mockUser.id
          ? {
              id: mockUser.id,
              username: mockUser.username,
              display_name: mockUser.display_name,
              created_at: mockUser.created_at,
            }
          : null
      ),
    };

    app = createApp({
      authDeps: { userRepository },
      healthDeps: { checkDbHealth: jest.fn().mockResolvedValue({ status: 'ok' }) },
    });
  });

  test('POST /api/v1/auth/login berhasil mengembalikan 200 dengan token JWT minimal, expires_in, dan user', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      username: 'Koordinator',
      password: plainPassword,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({
      token: expect.any(String),
      expires_in: env.jwtExpiresIn,
      user: {
        id: coordinatorId,
        username: 'koordinator',
        display_name: 'Koordinator AGS',
      },
    });
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(res.body.data.user.role).toBeUndefined();

    const decoded = jwt.verify(res.body.data.token, env.jwtSecret);
    expect(decoded.sub).toBe(coordinatorId);
    expect(decoded.username).toBe('koordinator');
    expect(decoded.role).toBeUndefined();
  });

  test('POST /api/v1/auth/login menolak kata sandi salah dengan 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      username: 'koordinator',
      password: 'PasswordSalah999',
    });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Username atau kata sandi salah.',
        request_id: expect.any(String),
      },
    });
  });

  test('POST /api/v1/auth/login menolak username tidak dikenal dengan pesan identik (401 INVALID_CREDENTIALS)', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      username: 'bukan_koordinator',
      password: plainPassword,
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Username atau kata sandi salah.');
  });

  test('POST /api/v1/auth/login menolak payload kosong/tidak valid dengan 400 VALIDATION_ERROR per kolom', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({});

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'username' }),
        expect.objectContaining({ field: 'password' }),
      ])
    );
  });

  test('POST /api/v1/auth/login membatasi percobaan berlebih dengan HTTP 429', async () => {
    const strictApp = createApp({
      authDeps: { userRepository },
      loginRateLimit: { max: 2, windowMs: 60_000 },
    });

    await request(strictApp)
      .post('/api/v1/auth/login')
      .send({ username: 'koordinator', password: 'salah1' });
    await request(strictApp)
      .post('/api/v1/auth/login')
      .send({ username: 'koordinator', password: 'salah2' });

    const blocked = await request(strictApp)
      .post('/api/v1/auth/login')
      .send({ username: 'koordinator', password: 'salah3' });

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      success: false,
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: expect.stringContaining('Terlalu banyak percobaan login'),
        request_id: expect.any(String),
      },
    });
  });

  test('GET /api/v1/auth/me menolak akses tanpa token dengan 401 UNAUTHENTICATED', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'UNAUTHENTICATED',
        message: expect.any(String),
        request_id: expect.any(String),
      },
    });
  });

  test('GET /api/v1/auth/me menolak token salah/rusak dengan 401 UNAUTHENTICATED', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer token-tidak-valid.abc.def');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('GET /api/v1/auth/me menolak token kedaluwarsa dengan 401 TOKEN_EXPIRED', async () => {
    const expiredToken = jwt.sign(
      { sub: coordinatorId, username: 'koordinator' },
      env.jwtSecret,
      { expiresIn: -10 }
    );

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  test('GET /api/v1/auth/me dengan token valid mengembalikan profil koordinator (200)', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      username: 'koordinator',
      password: plainPassword,
    });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        id: coordinatorId,
        username: 'koordinator',
        display_name: 'Koordinator AGS',
        created_at: '2026-12-06T00:00:00.000Z',
      },
    });
  });
});
