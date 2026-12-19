import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Configure isolated test environment BEFORE dynamically importing the server app
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_1234567890_strong_key_32chars';
process.env.RAZORPAY_KEY_SECRET = 'test_rzp_secret_12345';
process.env.RAZORPAY_KEY_ID = 'rzp_test_12345';
delete process.env.OPENAI_API_KEY;
delete process.env.GMAIL_USER;
delete process.env.GMAIL_APP_PASSWORD;

const { app, server } = await import('../src/index.js');

// Ensure local .env values (if present on disk) cannot leak into AI or SMTP paths during tests
delete process.env.OPENAI_API_KEY;
delete process.env.GMAIL_USER;
delete process.env.GMAIL_APP_PASSWORD;

const { default: User } = await import('../src/models/User.js');
const { default: College } = await import('../src/models/College.js');
const { default: Notification } = await import('../src/models/Notification.js');
const { default: Campaign } = await import('../src/models/Campaign.js');
const { default: Donation } = await import('../src/models/Donation.js');
const { default: Payment } = await import('../src/models/Payment.js');
const { default: Message } = await import('../src/models/Message.js');
const { getIO } = await import('../src/services/socketService.js');
const { default: seedSuperAdmin } = await import('../src/config/seedSuperAdmin.js');

const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

const signRazorpay = (orderId, paymentId) =>
  crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

const futureIsoDate = (daysAhead = 14) =>
  new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

describe('Campus Nexus End-to-End Integration & Security Suite', () => {
  let mongoServer;

  // Shared multi-tenant fixtures populated progressively across scenarios
  const state = {
    superAdmin: null,
    superAdminToken: '',

    collegeA: null,
    adminA: null,
    adminAToken: '',

    collegeB: null,
    adminB: null,
    adminBToken: '',

    studentAHigh: null,
    studentAHighToken: '',
    studentALow: null,
    studentALowToken: '',
    studentAPeer: null,
    studentAPeerToken: '',
    alumniA: null,
    alumniAToken: '',

    studentB: null,
    studentBToken: '',
    alumniB: null,
    alumniBToken: '',

    onboardingRequester: null,
    collegeRequestId: '',

    noticeAId: '',
    driveAId: '',
    campaignAId: '',
  };

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);

    // Seed primary Super Admin
    state.superAdmin = await User.create({
      name: 'Platform Super Admin',
      email: 'superadmin@campusnexus.tech',
      password: 'SuperPassword123!',
      role: 'superAdmin',
      verificationStatus: 'verified',
      planName: 'none',
      planStatus: 'none',
      paymentStatus: 'none',
      tokens: 999999,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'superadmin@campusnexus.tech',
        password: 'SuperPassword123!',
      });

    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.role, 'superAdmin');
    assert.ok(loginRes.body.token);
    state.superAdminToken = loginRes.body.token;
  });

  after(async () => {
    // Allow non-blocking background activity/notification hooks to settle cleanly
    await new Promise((resolve) => setTimeout(resolve, 150));

    try {
      const io = getIO();
      if (io) {
        await new Promise((resolve) => io.close(() => resolve()));
      }
    } catch {
      // Ignore if Socket.io was not initialized
    }

    if (server.listening) {
      await new Promise((resolve) => server.close(() => resolve()));
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  // ---------------------------------------------------------------------------
  // 1. Health, Multi-Tenant Bootstrap & Auth Security
  // ---------------------------------------------------------------------------
  describe('1. Health & Auth Security', () => {
    it('GET / returns 200 with Campus Nexus API health payload', async () => {
      const res = await request(app).get('/');
      assert.equal(res.status, 200);
      assert.equal(res.body.message, 'Campus Nexus API');
    });

    it('creates College A & College B with dedicated collegeAdmins (superAdmin)', async () => {
      const resA = await request(app)
        .post('/api/colleges')
        .set(authHeader(state.superAdminToken))
        .send({
          name: 'Alpha Institute of Technology',
          location: 'Bengaluru',
          domain: 'alpha.tech',
          website: 'https://alpha.tech',
          adminType: 'create',
          adminData: {
            name: 'Admin Alpha',
            email: 'admin+alpha@alpha.tech',
            password: 'AdminPassword123!',
          },
        });

      assert.equal(resA.status, 201);
      assert.ok(resA.body.college?._id);
      state.collegeA = resA.body.college;

      const resB = await request(app)
        .post('/api/colleges')
        .set(authHeader(state.superAdminToken))
        .send({
          name: 'Beta College of Engineering',
          location: 'Pune',
          domain: 'beta.tech',
          website: 'https://beta.tech',
          adminType: 'create',
          adminData: {
            name: 'Admin Beta',
            email: 'admin+beta@beta.tech',
            password: 'AdminPassword123!',
          },
        });

      assert.equal(resB.status, 201);
      assert.ok(resB.body.college?._id);
      state.collegeB = resB.body.college;

      // Login both College Admins
      const loginAdminA = await request(app).post('/api/auth/login').send({
        email: 'admin+alpha@alpha.tech',
        password: 'AdminPassword123!',
      });
      assert.equal(loginAdminA.status, 200);
      assert.equal(loginAdminA.body.role, 'collegeAdmin');
      state.adminA = loginAdminA.body;
      state.adminAToken = loginAdminA.body.token;

      const loginAdminB = await request(app).post('/api/auth/login').send({
        email: 'admin+beta@beta.tech',
        password: 'AdminPassword123!',
      });
      assert.equal(loginAdminB.status, 200);
      assert.equal(loginAdminB.body.role, 'collegeAdmin');
      state.adminB = loginAdminB.body;
      state.adminBToken = loginAdminB.body.token;
    });

    it('rejects privileged roles and short passwords on signup, accepts + alias & .tech TLD', async () => {
      const superAttempt = await request(app).post('/api/auth/signup').send({
        name: 'Rogue Super',
        email: 'rogue+super@campus.tech',
        password: 'ValidPassword123!',
        role: 'superAdmin',
      });
      assert.equal(superAttempt.status, 400);

      const collegeAdminAttempt = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Rogue Admin',
          email: 'rogue+admin@campus.tech',
          password: 'ValidPassword123!',
          role: 'collegeAdmin',
          collegeId: state.collegeA._id,
        });
      assert.equal(collegeAdminAttempt.status, 400);

      const shortPassAttempt = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Short Pass',
          email: 'short+pass@campus.tech',
          password: '1234567',
          role: 'student',
          collegeId: state.collegeA._id,
        });
      assert.equal(shortPassAttempt.status, 400);

      // Valid College A student signup with + email alias and .tech TLD
      const studentARes = await request(app).post('/api/auth/signup').send({
        name: 'Alice HighCGPA',
        email: 'alice+student@alpha.tech',
        password: 'StudentPassword123!',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(studentARes.status, 201);
      assert.equal(studentARes.body.role, 'student');
      assert.equal(studentARes.body.email, 'alice+student@alpha.tech');
      assert.ok(studentARes.body.token);
      state.studentAHigh = studentARes.body;
      state.studentAHighToken = studentARes.body.token;

      // Valid College A alumni signup with + email alias and .tech TLD
      const alumniARes = await request(app).post('/api/auth/signup').send({
        name: 'Bob Mentor',
        email: 'bob+alumni@alpha.tech',
        password: 'AlumniPassword123!',
        role: 'alumni',
        collegeId: state.collegeA._id,
        batch: 2020,
      });
      assert.equal(alumniARes.status, 201);
      assert.equal(alumniARes.body.role, 'alumni');
      assert.equal(alumniARes.body.email, 'bob+alumni@alpha.tech');
      state.alumniA = alumniARes.body;
      state.alumniAToken = alumniARes.body.token;

      // Additional College A students for CGPA & privacy tests
      const studentALowRes = await request(app).post('/api/auth/signup').send({
        name: 'Charlie LowCGPA',
        email: 'charlie+low@alpha.tech',
        password: 'StudentPassword123!',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(studentALowRes.status, 201);
      state.studentALow = studentALowRes.body;
      state.studentALowToken = studentALowRes.body.token;

      const studentAPeerRes = await request(app).post('/api/auth/signup').send({
        name: 'Diana Peer',
        email: 'diana+peer@alpha.tech',
        password: 'StudentPassword123!',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(studentAPeerRes.status, 201);
      state.studentAPeer = studentAPeerRes.body;
      state.studentAPeerToken = studentAPeerRes.body.token;

      // College B student & alumni
      const studentBRes = await request(app).post('/api/auth/signup').send({
        name: 'Eve BetaStudent',
        email: 'eve+student@beta.tech',
        password: 'StudentPassword123!',
        role: 'student',
        collegeId: state.collegeB._id,
      });
      assert.equal(studentBRes.status, 201);
      state.studentB = studentBRes.body;
      state.studentBToken = studentBRes.body.token;

      const alumniBRes = await request(app).post('/api/auth/signup').send({
        name: 'Frank BetaAlumni',
        email: 'frank+alumni@beta.tech',
        password: 'AlumniPassword123!',
        role: 'alumni',
        collegeId: state.collegeB._id,
        batch: 2019,
      });
      assert.equal(alumniBRes.status, 201);
      state.alumniB = alumniBRes.body;
      state.alumniBToken = alumniBRes.body.token;
    });

    it('authenticates all 4 roles across College A and College B via /api/auth/login', async () => {
      const credentials = [
        ['superadmin@campusnexus.tech', 'SuperPassword123!', 'superAdmin'],
        ['admin+alpha@alpha.tech', 'AdminPassword123!', 'collegeAdmin'],
        ['admin+beta@beta.tech', 'AdminPassword123!', 'collegeAdmin'],
        ['bob+alumni@alpha.tech', 'AlumniPassword123!', 'alumni'],
        ['frank+alumni@beta.tech', 'AlumniPassword123!', 'alumni'],
        ['alice+student@alpha.tech', 'StudentPassword123!', 'student'],
        ['eve+student@beta.tech', 'StudentPassword123!', 'student'],
      ];

      for (const [email, password, expectedRole] of credentials) {
        const res = await request(app)
          .post('/api/auth/login')
          .send({ email, password });
        assert.equal(res.status, 200, `Login failed for ${email}`);
        assert.equal(res.body.role, expectedRole);
        assert.ok(res.body.token);
      }
    });

    it('returns 403 on login AND 403 (not 401) for existing valid JWT once user is blocked', async () => {
      const signupRes = await request(app).post('/api/auth/signup').send({
        name: 'Suspended User',
        email: 'suspended+user@alpha.tech',
        password: 'SuspendPassword123!',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(signupRes.status, 201);
      const validJwtBeforeBlock = signupRes.body.token;
      const targetUserId = signupRes.body._id;

      // Confirm token works prior to block
      const beforeBlockProfile = await request(app)
        .get('/api/users/profile')
        .set(authHeader(validJwtBeforeBlock));
      assert.equal(beforeBlockProfile.status, 200);

      // College A Admin blocks the user
      const blockRes = await request(app)
        .put(`/api/users/${targetUserId}/block`)
        .set(authHeader(state.adminAToken));
      assert.equal(blockRes.status, 200);
      assert.equal(blockRes.body.isBlocked, true);

      // Login must return 403
      const blockedLogin = await request(app).post('/api/auth/login').send({
        email: 'suspended+user@alpha.tech',
        password: 'SuspendPassword123!',
      });
      assert.equal(blockedLogin.status, 403);

      // Presenting existing valid JWT on protected endpoint must return 403 (NOT 401)
      const blockedJwtRes = await request(app)
        .get('/api/users/profile')
        .set(authHeader(validJwtBeforeBlock));
      assert.equal(blockedJwtRes.status, 403);
      assert.notEqual(blockedJwtRes.status, 401);

      // Forgot-password on blocked account must return uniform 200 (no blocked-status leakage)
      const missingForgotRes = await request(app)
        .post('/api/auth/forgotpassword')
        .send({ email: 'nonexistent+blocked-check@alpha.tech' });
      const blockedForgotRes = await request(app)
        .post('/api/auth/forgotpassword')
        .send({ email: 'suspended+user@alpha.tech' });
      assert.equal(blockedForgotRes.status, 200);
      assert.equal(blockedForgotRes.body.message, missingForgotRes.body.message);

      // Clean up temporary user
      await request(app)
        .delete(`/api/users/${targetUserId}`)
        .set(authHeader(state.adminAToken));
    });

    it('enforces anti-enumeration on forgotpassword and invalidates prior JWTs after resetpassword', async () => {
      const signupRes = await request(app).post('/api/auth/signup').send({
        name: 'Reset Target',
        email: 'reset+target@alpha.tech',
        password: 'InitialPassword123!',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(signupRes.status, 201);
      const oldToken = signupRes.body.token;
      const userId = signupRes.body._id;
      const issuedAtMs = Date.now();

      // Anti-enumeration: non-existent email and existing email return identical 200 response
      const missingRes = await request(app)
        .post('/api/auth/forgotpassword')
        .send({ email: 'does-not-exist@alpha.tech' });
      assert.equal(missingRes.status, 200);

      const existingRes = await request(app)
        .post('/api/auth/forgotpassword')
        .send({ email: 'reset+target@alpha.tech' });
      assert.equal(existingRes.status, 200);
      assert.equal(existingRes.body.message, missingRes.body.message);

      // Confirm hashed token was stored by forgotpassword
      const userWithReset = await User.findById(userId).select(
        '+resetPasswordToken +resetPasswordExpire'
      );
      assert.ok(userWithReset.resetPasswordToken);
      assert.ok(userWithReset.resetPasswordExpire > Date.now());

      // Generate a known plaintext reset token via the model method so we can call the reset endpoint
      const rawResetToken = userWithReset.getResetPasswordToken();
      await userWithReset.save({ validateBeforeSave: false });

      // Wait beyond the 1-second JWT iat grace window so passwordChangedAt invalidates oldToken
      const waitMs = Math.max(0, 1250 - (Date.now() - issuedAtMs));
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }

      const resetRes = await request(app)
        .put(`/api/auth/resetpassword/${rawResetToken}`)
        .send({ password: 'RotatedPassword123!' });
      assert.equal(resetRes.status, 200);
      assert.equal(resetRes.body.success, true);

      // Previously issued JWT must now be rejected with 401
      const staleJwtRes = await request(app)
        .get('/api/users/profile')
        .set(authHeader(oldToken));
      assert.equal(staleJwtRes.status, 401);

      // Old password fails; new password logs in cleanly
      const oldPassLogin = await request(app).post('/api/auth/login').send({
        email: 'reset+target@alpha.tech',
        password: 'InitialPassword123!',
      });
      assert.equal(oldPassLogin.status, 401);

      const newPassLogin = await request(app).post('/api/auth/login').send({
        email: 'reset+target@alpha.tech',
        password: 'RotatedPassword123!',
      });
      assert.equal(newPassLogin.status, 200);
      assert.ok(newPassLogin.body.token);

      // Clean up temporary user
      await request(app)
        .delete(`/api/users/${userId}`)
        .set(authHeader(state.superAdminToken));
    });

    it('rejects weak, blocklisted, and overlong passwords with 400 on signup and password reset', async () => {
      const weakPasswords = [
        'password',
        'Password@123',
        '12345678',
        'Weakpass1',
        'a'.repeat(129),
      ];

      for (const badPassword of weakPasswords) {
        const signupRes = await request(app).post('/api/auth/signup').send({
          name: 'Weak Pass User',
          email: 'weak+pass@alpha.tech',
          password: badPassword,
          role: 'student',
          collegeId: state.collegeA._id,
        });
        assert.equal(
          signupRes.status,
          400,
          `Expected 400 on signup for weak password "${badPassword.slice(0, 20)}"`
        );
      }

      // Create valid user to test resetPassword strength & reuse rejection
      const validUserRes = await request(app).post('/api/auth/signup').send({
        name: 'Reset Strength Target',
        email: 'reset+strength@alpha.tech',
        password: 'StrongPass!2026',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(validUserRes.status, 201);
      const userId = validUserRes.body._id;

      const userDoc = await User.findById(userId);
      const rawResetToken = userDoc.getResetPasswordToken();
      await userDoc.save({ validateBeforeSave: false });

      // Verify upgraded 256-bit (64 hex chars) token entropy and <=15 min expiry
      assert.equal(rawResetToken.length, 64);
      assert.ok(userDoc.resetPasswordExpire.getTime() <= Date.now() + 15 * 60 * 1000 + 5000);

      for (const badPassword of weakPasswords) {
        const resetRes = await request(app)
          .put(`/api/auth/resetpassword/${rawResetToken}`)
          .send({ password: badPassword });
        assert.equal(
          resetRes.status,
          400,
          `Expected 400 on resetpassword for weak password "${badPassword.slice(0, 20)}"`
        );
      }

      // Reusing current password on reset must also fail with 400
      const samePassReset = await request(app)
        .put(`/api/auth/resetpassword/${rawResetToken}`)
        .send({ password: 'StrongPass!2026' });
      assert.equal(samePassReset.status, 400);

      await request(app)
        .delete(`/api/users/${userId}`)
        .set(authHeader(state.superAdminToken));
    });

    it('locks account with 423 after 5 consecutive failed logins and unlocks cleanly on password reset', async () => {
      const signupRes = await request(app).post('/api/auth/signup').send({
        name: 'Lockout Target',
        email: 'lockout+target@alpha.tech',
        password: 'StrongPass!2026',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(signupRes.status, 201);
      const userId = signupRes.body._id;

      // 4 consecutive failed logins return 401
      for (let i = 1; i <= 4; i += 1) {
        const failRes = await request(app).post('/api/auth/login').send({
          email: 'lockout+target@alpha.tech',
          password: `WrongPass!${i}00`,
        });
        assert.equal(failRes.status, 401, `Attempt ${i} should return 401`);
      }

      // 5th consecutive failed login triggers 423 Locked
      const fifthFailRes = await request(app).post('/api/auth/login').send({
        email: 'lockout+target@alpha.tech',
        password: 'WrongPass!500',
      });
      assert.equal(fifthFailRes.status, 423);

      // Even with the correct password, locked account returns 423
      const lockedCorrectPassRes = await request(app).post('/api/auth/login').send({
        email: 'lockout+target@alpha.tech',
        password: 'StrongPass!2026',
      });
      assert.equal(lockedCorrectPassRes.status, 423);

      // Confirm DB fields persisted and are stripped by toJSON()
      const lockedDoc = await User.findById(userId).select(
        '+failedLoginAttempts +lockUntil'
      );
      assert.equal(lockedDoc.failedLoginAttempts, 5);
      assert.ok(lockedDoc.lockUntil && lockedDoc.lockUntil.getTime() > Date.now());
      const serialized = lockedDoc.toJSON();
      assert.equal(
        Object.prototype.hasOwnProperty.call(serialized, 'failedLoginAttempts'),
        false
      );
      assert.equal(
        Object.prototype.hasOwnProperty.call(serialized, 'lockUntil'),
        false
      );

      // Password reset unlocks the account cleanly
      const rawResetToken = lockedDoc.getResetPasswordToken();
      await lockedDoc.save({ validateBeforeSave: false });

      const unlockResetRes = await request(app)
        .put(`/api/auth/resetpassword/${rawResetToken}`)
        .send({ password: 'UnlockedPass!2026' });
      assert.equal(unlockResetRes.status, 200);
      assert.equal(unlockResetRes.body.success, true);

      const unlockedDoc = await User.findById(userId).select(
        '+failedLoginAttempts +lockUntil'
      );
      assert.equal(unlockedDoc.failedLoginAttempts, 0);
      assert.equal(unlockedDoc.lockUntil, null);

      const postUnlockLogin = await request(app).post('/api/auth/login').send({
        email: 'lockout+target@alpha.tech',
        password: 'UnlockedPass!2026',
      });
      assert.equal(postUnlockLogin.status, 200);
      assert.ok(postUnlockLogin.body.token);

      await request(app)
        .delete(`/api/users/${userId}`)
        .set(authHeader(state.superAdminToken));
    });

    it('enforces current password, blocks reuse, rotates token, and invalidates old JWT on PUT /api/auth/change-password', async () => {
      const signupRes = await request(app).post('/api/auth/signup').send({
        name: 'Change Pass User',
        email: 'changepass+user@alpha.tech',
        password: 'StrongPass!2026',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(signupRes.status, 201);
      const oldToken = signupRes.body.token;
      const userId = signupRes.body._id;
      const issuedAtMs = Date.now();

      // Reject wrong currentPassword -> 401
      const wrongCurrentRes = await request(app)
        .put('/api/auth/change-password')
        .set(authHeader(oldToken))
        .send({
          currentPassword: 'WrongCurrent!2026',
          newPassword: 'NewStrongPass!2026',
        });
      assert.equal(wrongCurrentRes.status, 401);

      // Reject reusing same password -> 400
      const reuseSameRes = await request(app)
        .put('/api/auth/change-password')
        .set(authHeader(oldToken))
        .send({
          currentPassword: 'StrongPass!2026',
          newPassword: 'StrongPass!2026',
        });
      assert.equal(reuseSameRes.status, 400);

      // Reject weak/blocklisted newPassword -> 400
      const weakNewRes = await request(app)
        .put('/api/auth/change-password')
        .set(authHeader(oldToken))
        .send({
          currentPassword: 'StrongPass!2026',
          newPassword: 'Password@123',
        });
      assert.equal(weakNewRes.status, 400);

      // Wait beyond the 1-second JWT iat grace window so passwordChangedAt invalidates oldToken
      const waitMs = Math.max(0, 1250 - (Date.now() - issuedAtMs));
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }

      // Accept valid strong password -> 200 + fresh token
      const changeRes = await request(app)
        .put('/api/auth/change-password')
        .set(authHeader(oldToken))
        .send({
          currentPassword: 'StrongPass!2026',
          newPassword: 'RotatedStrong!2026',
        });
      assert.equal(changeRes.status, 200);
      assert.equal(changeRes.body.success, true);
      assert.ok(changeRes.body.token);
      assert.equal(changeRes.body.user.token, changeRes.body.token);
      const newToken = changeRes.body.token;

      // New token works immediately on protected endpoints
      const newTokenProfile = await request(app)
        .get('/api/users/profile')
        .set(authHeader(newToken));
      assert.equal(newTokenProfile.status, 200);

      // Old JWT is immediately invalidated with 401
      const oldTokenProfile = await request(app)
        .get('/api/users/profile')
        .set(authHeader(oldToken));
      assert.equal(oldTokenProfile.status, 401);

      // Old password fails login, new password logs in cleanly
      const oldPassLogin = await request(app).post('/api/auth/login').send({
        email: 'changepass+user@alpha.tech',
        password: 'StrongPass!2026',
      });
      assert.equal(oldPassLogin.status, 401);

      const newPassLogin = await request(app).post('/api/auth/login').send({
        email: 'changepass+user@alpha.tech',
        password: 'RotatedStrong!2026',
      });
      assert.equal(newPassLogin.status, 200);
      assert.ok(newPassLogin.body.token);

      await request(app)
        .delete(`/api/users/${userId}`)
        .set(authHeader(state.superAdminToken));
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Super Admin Governance & Analytics
  // ---------------------------------------------------------------------------
  describe('2. Super Admin Governance & Analytics', () => {
    it('hides adminId on public GET /api/colleges and exposes populated adminId only on GET /api/colleges/manage', async () => {
      const publicRes = await request(app).get('/api/colleges');
      assert.equal(publicRes.status, 200);
      assert.ok(Array.isArray(publicRes.body));
      assert.ok(publicRes.body.length >= 2);
      for (const college of publicRes.body) {
        assert.equal(
          Object.prototype.hasOwnProperty.call(college, 'adminId'),
          false,
          'Public college list must not expose adminId'
        );
      }

      // Non-superAdmin rejected on /api/colleges/manage
      for (const nonSuperToken of [
        state.adminAToken,
        state.alumniAToken,
        state.studentAHighToken,
      ]) {
        const forbiddenRes = await request(app)
          .get('/api/colleges/manage')
          .set(authHeader(nonSuperToken));
        assert.equal(forbiddenRes.status, 403);
      }

      // superAdmin gets populated adminId { name, email }
      const manageRes = await request(app)
        .get('/api/colleges/manage')
        .set(authHeader(state.superAdminToken));
      assert.equal(manageRes.status, 200);
      const managedA = manageRes.body.find(
        (c) => c._id.toString() === state.collegeA._id.toString()
      );
      assert.ok(managedA);
      assert.equal(managedA.adminId.name, 'Admin Alpha');
      assert.equal(managedA.adminId.email, 'admin+alpha@alpha.tech');
      assert.equal(managedA.adminId.password, undefined);
    });

    it('processes college onboarding requests once (200) and blocks replay (409)', async () => {
      // User signs up selecting 'other' college to trigger a CollegeRequest
      const signupOther = await request(app).post('/api/auth/signup').send({
        name: 'Grace Onboarder',
        email: 'grace+onboard@gamma.tech',
        password: 'OnboardPassword123!',
        role: 'student',
        collegeId: 'other',
        pendingCollege: 'Gamma University of Science',
        pendingCollegeAddress: 'Hyderabad, India',
        pendingCollegeWebsite: 'https://gamma.tech',
      });
      assert.equal(signupOther.status, 201);
      state.onboardingRequester = signupOther.body;

      // Non-superAdmin cannot read onboarding requests
      const forbiddenReqs = await request(app)
        .get('/api/super/requests')
        .set(authHeader(state.adminAToken));
      assert.equal(forbiddenReqs.status, 403);

      // SuperAdmin lists requests
      const listRes = await request(app)
        .get('/api/super/requests')
        .set(authHeader(state.superAdminToken));
      assert.equal(listRes.status, 200);
      const pendingReq = listRes.body.find(
        (r) => r.collegeName === 'Gamma University of Science'
      );
      assert.ok(pendingReq);
      assert.equal(pendingReq.status, 'pending');
      state.collegeRequestId = pendingReq._id;

      // First approval succeeds (200)
      const approveRes = await request(app)
        .put(`/api/super/requests/${state.collegeRequestId}/approve`)
        .set(authHeader(state.superAdminToken));
      assert.equal(approveRes.status, 200);
      assert.equal(approveRes.body.college.name, 'Gamma University of Science');

      // Requester is automatically linked to the newly created college
      const updatedRequester = await User.findById(
        state.onboardingRequester._id
      ).lean();
      assert.equal(
        updatedRequester.collegeId.toString(),
        approveRes.body.college._id.toString()
      );
      assert.equal(updatedRequester.pendingCollege, '');

      // Replaying approval must fail with 409
      const replayRes = await request(app)
        .put(`/api/super/requests/${state.collegeRequestId}/approve`)
        .set(authHeader(state.superAdminToken));
      assert.equal(replayRes.status, 409);
    });

    it('returns real 6-month monthlyRevenueSeries & accurate counts on GET /api/analytics and rejects non-superAdmin', async () => {
      for (const token of [
        state.adminAToken,
        state.alumniAToken,
        state.studentAHighToken,
      ]) {
        const denied = await request(app)
          .get('/api/analytics')
          .set(authHeader(token));
        assert.equal(denied.status, 403);
      }

      const res = await request(app)
        .get('/api/analytics')
        .set(authHeader(state.superAdminToken));
      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.body.monthlyRevenueSeries));
      assert.equal(res.body.monthlyRevenueSeries.length, 6);
      for (const bucket of res.body.monthlyRevenueSeries) {
        assert.equal(typeof bucket.month, 'string');
        assert.equal(typeof bucket.subscriptions, 'number');
        assert.equal(typeof bucket.donations, 'number');
        assert.equal(bucket.total, bucket.subscriptions + bucket.donations);
      }

      const [expectedColleges, expectedNonSuperUsers, expectedStudents, expectedAlumni, expectedAdmins] =
        await Promise.all([
          College.countDocuments(),
          User.countDocuments({ role: { $ne: 'superAdmin' } }),
          User.countDocuments({ role: 'student' }),
          User.countDocuments({ role: 'alumni' }),
          User.countDocuments({ role: 'collegeAdmin' }),
        ]);

      assert.equal(res.body.colleges.total, expectedColleges);
      assert.equal(res.body.users.total, expectedNonSuperUsers);
      assert.equal(res.body.users.roleBreakdown.students, expectedStudents);
      assert.equal(res.body.users.roleBreakdown.alumni, expectedAlumni);
      assert.equal(res.body.users.roleBreakdown.admins, expectedAdmins);
    });

    it('refuses deleting self or any superAdmin via DELETE /api/users/:id', async () => {
      // SuperAdmin cannot delete self
      const deleteSelf = await request(app)
        .delete(`/api/users/${state.superAdmin._id}`)
        .set(authHeader(state.superAdminToken));
      assert.equal(deleteSelf.status, 400);

      // Seed a second superAdmin and confirm neither superAdmin nor collegeAdmin can delete them
      const secondSuper = await User.create({
        name: 'Backup Super Admin',
        email: 'backup+super@campusnexus.tech',
        password: 'SuperPassword123!',
        role: 'superAdmin',
      });

      const deleteOtherSuperBySuper = await request(app)
        .delete(`/api/users/${secondSuper._id}`)
        .set(authHeader(state.superAdminToken));
      assert.equal(deleteOtherSuperBySuper.status, 400);

      const deleteSuperByCollegeAdmin = await request(app)
        .delete(`/api/users/${state.superAdmin._id}`)
        .set(authHeader(state.adminAToken));
      assert.equal(deleteSuperByCollegeAdmin.status, 400);

      // CollegeAdmin also cannot delete self
      const collegeAdminDeleteSelf = await request(app)
        .delete(`/api/users/${state.adminA._id}`)
        .set(authHeader(state.adminAToken));
      assert.equal(collegeAdminDeleteSelf.status, 400);

      // Confirm accounts still exist, then remove backup superAdmin directly
      assert.ok(await User.findById(state.superAdmin._id));
      assert.ok(await User.findById(secondSuper._id));
      await User.findByIdAndDelete(secondSuper._id);
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Multi-Tenant (collegeId) Isolation & College Admin
  // ---------------------------------------------------------------------------
  describe('3. Multi-Tenant (collegeId) Isolation & College Admin', () => {
    it('blocks College B admin (403) across all College A admin resources', async () => {
      // Seed a notice and a placement drive inside College A
      const noticeRes = await request(app)
        .post('/api/notices')
        .set(authHeader(state.adminAToken))
        .send({
          title: 'College A Orientation Notice',
          content: 'Mandatory attendance for all College A members.',
          type: 'Announcement',
        });
      assert.equal(noticeRes.status, 201);
      state.noticeAId = noticeRes.body._id;

      const driveRes = await request(app)
        .post('/api/drives')
        .set(authHeader(state.adminAToken))
        .send({
          companyName: 'Tenant Isolation Corp',
          role: 'Junior Engineer',
          description: 'College A only drive',
          eligibility: { minCGPA: 0 },
          deadline: futureIsoDate(10),
        });
      assert.equal(driveRes.status, 201);
      const isoDriveId = driveRes.body._id;

      // Student A requests verification so alumniA is also testable
      const verifyReq = await request(app)
        .post('/api/users/verify-request')
        .set(authHeader(state.alumniAToken))
        .send({ graduationYear: 2020 });
      assert.equal(verifyReq.status, 200);

      // 1. College B admin viewing College A stats -> 403
      const statsForbidden = await request(app)
        .get(`/api/colleges/${state.collegeA._id}/stats`)
        .set(authHeader(state.adminBToken));
      assert.equal(statsForbidden.status, 403);

      // 2. College B admin blocking College A student -> 403
      const blockForbidden = await request(app)
        .put(`/api/users/${state.studentAHigh._id}/block`)
        .set(authHeader(state.adminBToken));
      assert.equal(blockForbidden.status, 403);

      // 3. College B admin deleting College A notice -> 403
      const deleteNoticeForbidden = await request(app)
        .delete(`/api/notices/${state.noticeAId}`)
        .set(authHeader(state.adminBToken));
      assert.equal(deleteNoticeForbidden.status, 403);

      // 4. College B admin updating College A drive status -> 403
      const driveStatusForbidden = await request(app)
        .put(`/api/drives/${isoDriveId}/status`)
        .set(authHeader(state.adminBToken))
        .send({ studentId: state.studentAHigh._id, status: 'shortlisted' });
      assert.equal(driveStatusForbidden.status, 403);

      // 5. College B admin verifying College A alumni -> 403
      const verifyForbidden = await request(app)
        .put(`/api/college-admin/verifications/${state.alumniA._id}`)
        .set(authHeader(state.adminBToken))
        .send({ status: 'verified' });
      assert.equal(verifyForbidden.status, 403);

      // Clean up isolation drive so Section 5 starts cleanly
      const delDrive = await request(app)
        .delete(`/api/drives/${isoDriveId}`)
        .set(authHeader(state.adminAToken));
      assert.equal(delDrive.status, 200);
    });

    it('verifies College A alumni once (+25 score, Verified Alumni badge, request_verified Notification) without double-reward on replay', async () => {
      const beforeUser = await User.findById(state.alumniA._id).lean();
      const initialScore = beforeUser.contributionScore || 0;

      const firstVerify = await request(app)
        .put(`/api/college-admin/verifications/${state.alumniA._id}`)
        .set(authHeader(state.adminAToken))
        .send({ status: 'verified', adminNote: 'Degree verified' });
      assert.equal(firstVerify.status, 200);
      assert.equal(firstVerify.body.status, 'verified');

      const afterFirst = await User.findById(state.alumniA._id).lean();
      assert.equal(afterFirst.verificationStatus, 'verified');
      assert.equal(afterFirst.contributionScore, initialScore + 25);
      assert.ok(afterFirst.badges.includes('Verified Alumni'));

      const notif = await Notification.findOne({
        recipient: state.alumniA._id,
        type: 'request_verified',
      }).lean();
      assert.ok(notif, 'Expected request_verified Notification in MongoDB');

      // Replaying verified must NOT grant another +25 or duplicate badge
      const secondVerify = await request(app)
        .put(`/api/college-admin/verifications/${state.alumniA._id}`)
        .set(authHeader(state.adminAToken))
        .send({ status: 'verified' });
      assert.equal(secondVerify.status, 200);

      const afterSecond = await User.findById(state.alumniA._id).lean();
      assert.equal(afterSecond.contributionScore, initialScore + 25);
      assert.equal(
        afterSecond.badges.filter((b) => b === 'Verified Alumni').length,
        1
      );
    });

    it('creates campaign, reviews reports, and returns stats & top-alumni without Mongo sort error', async () => {
      // Populate alumniA experience & company so top-alumni aggregation sorts real data
      const alumniProfileUpdate = await request(app)
        .put('/api/users/profile')
        .set(authHeader(state.alumniAToken))
        .send({
          company: 'QuantSys',
          currentRole: 'Staff Software Engineer',
          experience: [
            {
              role: 'Staff Software Engineer',
              company: 'QuantSys',
              duration: '2022-Present',
              description: 'Distributed backend systems',
            },
            {
              role: 'Software Engineer',
              company: 'CloudBase',
              duration: '2020-2022',
              description: 'Core APIs',
            },
          ],
        });
      assert.equal(alumniProfileUpdate.status, 200);

      // Create fundraising campaign (reused in Section 8 donation verification)
      const campRes = await request(app)
        .post('/api/college-admin/campaigns')
        .set(authHeader(state.adminAToken))
        .send({
          title: 'Campus Innovation Lab Fund',
          description: 'Funding GPUs and robotics kits for undergraduates.',
          goalAmount: 500000,
          endDate: futureIsoDate(60),
        });
      assert.equal(campRes.status, 201);
      assert.equal(campRes.body.raisedAmount, 0);
      state.campaignAId = campRes.body._id;

      // Cross-college report attempt fails (403)
      const crossReport = await request(app)
        .post('/api/college-admin/reports')
        .set(authHeader(state.studentAHighToken))
        .send({ targetId: state.studentB._id, reason: 'Cross-college test' });
      assert.equal(crossReport.status, 403);

      // Same-college report succeeds (201)
      const reportRes = await request(app)
        .post('/api/college-admin/reports')
        .set(authHeader(state.studentAHighToken))
        .send({
          targetId: state.studentALow._id,
          reason: 'Spam posting in campus forum',
        });
      assert.equal(reportRes.status, 201);
      const reportId = reportRes.body._id;

      // College B admin cannot resolve College A's report
      const crossResolve = await request(app)
        .put(`/api/college-admin/reports/${reportId}`)
        .set(authHeader(state.adminBToken))
        .send({ status: 'resolved', adminNote: 'Unauthorized attempt' });
      assert.equal(crossResolve.status, 403);

      // College A admin reviews and resolves report
      const resolveRes = await request(app)
        .put(`/api/college-admin/reports/${reportId}`)
        .set(authHeader(state.adminAToken))
        .send({ status: 'resolved', adminNote: 'Warning issued' });
      assert.equal(resolveRes.status, 200);
      assert.equal(resolveRes.body.status, 'resolved');

      // College A admin stats & top-alumni execute cleanly
      const statsRes = await request(app)
        .get('/api/college-admin/stats')
        .set(authHeader(state.adminAToken));
      assert.equal(statsRes.status, 200);
      assert.ok(statsRes.body.students >= 3);
      assert.ok(statsRes.body.alumni >= 1);
      assert.ok(statsRes.body.activeCampaignsCount >= 1);
      assert.equal(statsRes.body.reportsPending, 0);

      const topAlumniRes = await request(app)
        .get('/api/college-admin/top-alumni')
        .set(authHeader(state.adminAToken));
      assert.equal(topAlumniRes.status, 200);
      assert.ok(Array.isArray(topAlumniRes.body));
      assert.equal(topAlumniRes.body.length, 1);
      assert.equal(topAlumniRes.body[0]._id.toString(), state.alumniA._id.toString());
      assert.equal(topAlumniRes.body[0].expCount, 2);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Public & Directory Profile Privacy + Scoped Search
  // ---------------------------------------------------------------------------
  describe('4. Public & Directory Profile Privacy', () => {
    it('persists cgpa & isPublic on PUT /api/users/profile and rejects javascript: socialLinks', async () => {
      // Claim unique username for studentAHigh
      const handleRes = await request(app)
        .put('/api/users/username')
        .set(authHeader(state.studentAHighToken))
        .send({ username: 'alice_dev' });
      assert.equal(handleRes.status, 200);
      assert.equal(handleRes.body.username, 'alice_dev');

      // Reject javascript: XSS URI in socialLinks
      const xssProfile = await request(app)
        .put('/api/users/profile')
        .set(authHeader(state.studentAHighToken))
        .send({
          socialLinks: [{ platform: 'Portfolio', url: 'javascript:alert(1)' }],
        });
      assert.equal(xssProfile.status, 400);

      // Persist valid cgpa, isPublic, skills, and safe socialLinks
      const validProfile = await request(app)
        .put('/api/users/profile')
        .set(authHeader(state.studentAHighToken))
        .send({
          cgpa: 8.5,
          isPublic: true,
          skills: ['C++', 'Node.js', 'MongoDB'],
          socialLinks: [
            { platform: 'GitHub', url: 'https://github.com/alice-dev' },
          ],
        });
      assert.equal(validProfile.status, 200);
      assert.equal(validProfile.body.cgpa, 8.5);
      assert.equal(validProfile.body.isPublic, true);

      // Seed resume & resetPasswordToken on studentAHigh in DB to verify public endpoints never leak them
      await User.findByIdAndUpdate(state.studentAHigh._id, {
        $set: {
          resume: 'https://res.cloudinary.com/demo/raw/upload/secret-resume.pdf',
          resetPasswordToken: 'hashed_secret_token_xyz',
        },
      });
    });

    it('never leaks sensitive fields or admin accounts on GET /api/users/:id & /u/:username and respects isPublic: false', async () => {
      const forbiddenKeys = [
        'email',
        'resume',
        'tokens',
        'resetPasswordToken',
        'resetPasswordExpire',
        'password',
        'planName',
      ];

      // Public profile by ID
      const byIdRes = await request(app).get(`/api/users/${state.studentAHigh._id}`);
      assert.equal(byIdRes.status, 200);
      assert.equal(byIdRes.body.name, 'Alice HighCGPA');
      for (const key of forbiddenKeys) {
        assert.equal(
          Object.prototype.hasOwnProperty.call(byIdRes.body, key),
          false,
          `GET /api/users/:id leaked sensitive field "${key}"`
        );
      }

      // Public profile by username
      const byUsernameRes = await request(app).get('/api/users/u/alice_dev');
      assert.equal(byUsernameRes.status, 200);
      assert.equal(byUsernameRes.body.username, 'alice_dev');
      for (const key of forbiddenKeys) {
        assert.equal(
          Object.prototype.hasOwnProperty.call(byUsernameRes.body, key),
          false,
          `GET /api/users/u/:username leaked sensitive field "${key}"`
        );
      }

      // Admin accounts must never be accessible on public profile endpoints
      await User.findByIdAndUpdate(state.adminA._id, {
        $set: { username: 'admin_alpha_hidden' },
      });

      const adminById = await request(app).get(`/api/users/${state.adminA._id}`);
      assert.equal(adminById.status, 404);

      const adminByHandle = await request(app).get('/api/users/u/admin_alpha_hidden');
      assert.equal(adminByHandle.status, 404);

      const superById = await request(app).get(`/api/users/${state.superAdmin._id}`);
      assert.equal(superById.status, 404);

      // Setting isPublic: false hides profile with 404 on both endpoints
      const hideRes = await request(app)
        .put('/api/users/profile')
        .set(authHeader(state.studentAHighToken))
        .send({ isPublic: false });
      assert.equal(hideRes.status, 200);
      assert.equal(hideRes.body.isPublic, false);

      assert.equal(
        (await request(app).get(`/api/users/${state.studentAHigh._id}`)).status,
        404
      );
      assert.equal(
        (await request(app).get('/api/users/u/alice_dev')).status,
        404
      );

      // Restore isPublic: true
      const unhideRes = await request(app)
        .put('/api/users/profile')
        .set(authHeader(state.studentAHighToken))
        .send({ isPublic: true });
      assert.equal(unhideRes.status, 200);
    });

    it('handles GET /api/search?q=C++ safely without regex crash, hides emails & admins, and isolates by collegeId', async () => {
      // Give College B student the same 'C++' skill and College A admin a matching name
      await request(app)
        .put('/api/users/profile')
        .set(authHeader(state.studentBToken))
        .send({ skills: ['C++', 'Rust'], cgpa: 9.0 });

      await User.findByIdAndUpdate(state.adminA._id, {
        $set: { skills: ['C++'] },
      });

      const searchRes = await request(app)
        .get(`/api/search?q=${encodeURIComponent('C++')}`)
        .set(authHeader(state.studentAHighToken));

      assert.equal(searchRes.status, 200);
      assert.ok(Array.isArray(searchRes.body.users));
      assert.ok(searchRes.body.users.length >= 1);

      const matchedIds = searchRes.body.users.map((u) => u._id.toString());
      assert.ok(matchedIds.includes(state.studentAHigh._id.toString()));
      assert.equal(
        matchedIds.includes(state.studentB._id.toString()),
        false,
        'Search must isolate users by collegeId'
      );
      assert.equal(
        matchedIds.includes(state.adminA._id.toString()),
        false,
        'Search must exclude admin accounts'
      );

      for (const u of searchRes.body.users) {
        assert.equal(
          Object.prototype.hasOwnProperty.call(u, 'email'),
          false,
          'Search results must never expose email'
        );
        assert.ok(['student', 'alumni'].includes(u.role));
      }

      // Searching directly for College A admin's name must also exclude admin accounts
      const adminNameSearch = await request(app)
        .get(`/api/search?q=${encodeURIComponent('Admin Alpha')}`)
        .set(authHeader(state.studentAHighToken));
      assert.equal(adminNameSearch.status, 200);
      assert.equal(adminNameSearch.body.users.length, 0);

      // Global directory must omit email and exclude admin accounts
      const globalDirRes = await request(app)
        .get('/api/users?global=true')
        .set(authHeader(state.studentAHighToken));
      assert.equal(globalDirRes.status, 200);
      assert.ok(Array.isArray(globalDirRes.body));
      assert.ok(globalDirRes.body.length >= 2);
      for (const member of globalDirRes.body) {
        assert.equal(
          Object.prototype.hasOwnProperty.call(member, 'email'),
          false,
          'Global directory must not leak email addresses'
        );
        assert.ok(['student', 'alumni'].includes(member.role));
      }
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Placement Drives (College Admin + Student)
  // ---------------------------------------------------------------------------
  describe('5. Placement Drives (College Admin + Student)', () => {
    it('enforces college isolation, minCGPA, duplicate prevention, peer-application redaction, and drive_update notifications', async () => {
      // Configure CGPA for College A students
      assert.equal(
        (
          await request(app)
            .put('/api/users/profile')
            .set(authHeader(state.studentALowToken))
            .send({ cgpa: 6.5 })
        ).status,
        200
      );
      assert.equal(
        (
          await request(app)
            .put('/api/users/profile')
            .set(authHeader(state.studentAPeerToken))
            .send({ cgpa: 8.9 })
        ).status,
        200
      );

      // College A admin creates drive with minCGPA: 7.5
      const createDriveRes = await request(app)
        .post('/api/drives')
        .set(authHeader(state.adminAToken))
        .send({
          companyName: 'Apex Systems',
          role: 'Backend Engineer',
          description: 'Full-time campus hiring drive',
          eligibility: { minCGPA: 7.5, skills: ['Node.js'], branches: ['CSE'] },
          deadline: futureIsoDate(20),
        });
      assert.equal(createDriveRes.status, 201);
      state.driveAId = createDriveRes.body._id;

      // College B student (cgpa 9.0) gets 403 applying to College A drive
      const crossCollegeApply = await request(app)
        .post(`/api/drives/${state.driveAId}/apply`)
        .set(authHeader(state.studentBToken));
      assert.equal(crossCollegeApply.status, 403);

      // College A student with cgpa 6.5 gets 400
      const lowCgpaApply = await request(app)
        .post(`/api/drives/${state.driveAId}/apply`)
        .set(authHeader(state.studentALowToken));
      assert.equal(lowCgpaApply.status, 400);

      // College A student with cgpa 8.5 applies cleanly (200)
      const highCgpaApply = await request(app)
        .post(`/api/drives/${state.driveAId}/apply`)
        .set(authHeader(state.studentAHighToken));
      assert.equal(highCgpaApply.status, 200);

      // Duplicate application fails (400)
      const duplicateApply = await request(app)
        .post(`/api/drives/${state.driveAId}/apply`)
        .set(authHeader(state.studentAHighToken));
      assert.equal(duplicateApply.status, 400);

      // Peer student in College A also applies so we can verify redaction
      const peerApply = await request(app)
        .post(`/api/drives/${state.driveAId}/apply`)
        .set(authHeader(state.studentAPeerToken));
      assert.equal(peerApply.status, 200);

      // Student GET /api/drives sees ONLY their own application (never peers')
      const studentDrivesRes = await request(app)
        .get('/api/drives')
        .set(authHeader(state.studentAHighToken));
      assert.equal(studentDrivesRes.status, 200);
      const targetDrive = studentDrivesRes.body.find(
        (d) => d._id.toString() === state.driveAId.toString()
      );
      assert.ok(targetDrive);
      assert.equal(targetDrive.applicantCount, 2);
      assert.equal(targetDrive.applications.length, 1);
      assert.equal(
        targetDrive.applications[0].studentId.toString(),
        state.studentAHigh._id.toString()
      );

      // College A admin updates studentAHigh status to 'shortlisted'
      const statusUpdateRes = await request(app)
        .put(`/api/drives/${state.driveAId}/status`)
        .set(authHeader(state.adminAToken))
        .send({ studentId: state.studentAHigh._id, status: 'shortlisted' });
      assert.equal(statusUpdateRes.status, 200);

      // Verify drive_update Notification persisted cleanly in MongoDB
      const driveNotif = await Notification.findOne({
        recipient: state.studentAHigh._id,
        type: 'drive_update',
      }).lean();
      assert.ok(driveNotif, 'Expected drive_update Notification in MongoDB');
      assert.ok(driveNotif.message.includes('Apex Systems'));
      assert.ok(driveNotif.message.includes('shortlisted'));
    });
  });

  // ---------------------------------------------------------------------------
  // 6. Mentorship, Referrals & Goals State Machines
  // ---------------------------------------------------------------------------
  describe('6. Mentorship, Referrals & Goals State Machines', () => {
    it('enforces mentorship transitions and blocks duplicate studentsHelped farming', async () => {
      const reqRes = await request(app)
        .post('/api/mentorship/request')
        .set(authHeader(state.studentAHighToken))
        .send({
          mentorId: state.alumniA._id,
          message: 'Would love guidance on backend architecture.',
        });
      assert.equal(reqRes.status, 201);
      assert.equal(reqRes.body.status, 'pending');
      const mentorshipId = reqRes.body._id;

      // Alumni accepts -> studentsHelped becomes 1
      const acceptRes = await request(app)
        .put(`/api/mentorship/${mentorshipId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'accepted' });
      assert.equal(acceptRes.status, 200);
      assert.equal(acceptRes.body.status, 'accepted');

      let mentorDoc = await User.findById(state.alumniA._id).lean();
      assert.equal(mentorDoc.impactStats.studentsHelped, 1);

      // Replaying 'accepted' fails with 400 and studentsHelped stays 1
      const replayAccept = await request(app)
        .put(`/api/mentorship/${mentorshipId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'accepted' });
      assert.equal(replayAccept.status, 400);

      mentorDoc = await User.findById(state.alumniA._id).lean();
      assert.equal(mentorDoc.impactStats.studentsHelped, 1);

      // Transitioning accepted -> completed succeeds
      const completeRes = await request(app)
        .put(`/api/mentorship/${mentorshipId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'completed' });
      assert.equal(completeRes.status, 200);
      assert.equal(completeRes.body.status, 'completed');
    });

    it('escapes regex metacharacters on referral roles and awards stage points once without replay farming', async () => {
      const beforeMentor = await User.findById(state.alumniA._id).lean();
      const baseScore = beforeMentor.contributionScore || 0;

      // Role contains regex metacharacters: +, (, )
      const refRes = await request(app)
        .post('/api/referrals/request')
        .set(authHeader(state.studentAHighToken))
        .send({
          alumniId: state.alumniA._id,
          company: 'QuantSys (India)+',
          role: 'C++ Developer (Backend)',
          jobType: 'full-time',
          resume: 'https://example.com/alice-cv.pdf',
          message: 'Passionate about low-latency C++ services.',
        });
      assert.equal(refRes.status, 201);
      assert.equal(refRes.body.role, 'C++ Developer (Backend)');
      const referralId = refRes.body._id;

      // Exact duplicate with regex metacharacters is cleanly rejected (400, not 500)
      const dupRef = await request(app)
        .post('/api/referrals/request')
        .set(authHeader(state.studentAHighToken))
        .send({
          alumniId: state.alumniA._id,
          company: 'QuantSys (India)+',
          role: 'C++ Developer (Backend)',
          resume: 'https://example.com/alice-cv.pdf',
        });
      assert.equal(dupRef.status, 400);

      // accepted (+0)
      const stepAccepted = await request(app)
        .put(`/api/referrals/${referralId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'accepted' });
      assert.equal(stepAccepted.status, 200);
      assert.equal(
        (await User.findById(state.alumniA._id).lean()).contributionScore,
        baseScore
      );

      // referred (+20, referralsGiven: 1)
      const stepReferred = await request(app)
        .put(`/api/referrals/${referralId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'referred' });
      assert.equal(stepReferred.status, 200);
      let mentorAfter = await User.findById(state.alumniA._id).lean();
      assert.equal(mentorAfter.contributionScore, baseScore + 20);
      assert.equal(mentorAfter.impactStats.referralsGiven, 1);

      // interview (+30 -> total +50)
      const stepInterview = await request(app)
        .put(`/api/referrals/${referralId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'interview' });
      assert.equal(stepInterview.status, 200);
      mentorAfter = await User.findById(state.alumniA._id).lean();
      assert.equal(mentorAfter.contributionScore, baseScore + 50);

      // selected (+100 -> total +150, successfulPlacements: 1)
      const stepSelected = await request(app)
        .put(`/api/referrals/${referralId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'selected' });
      assert.equal(stepSelected.status, 200);
      mentorAfter = await User.findById(state.alumniA._id).lean();
      assert.equal(mentorAfter.contributionScore, baseScore + 150);
      assert.equal(mentorAfter.impactStats.successfulPlacements, 1);

      // Replaying 'selected' fails (400) and awards zero extra points
      const replaySelected = await request(app)
        .put(`/api/referrals/${referralId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'selected' });
      assert.equal(replaySelected.status, 400);

      mentorAfter = await User.findById(state.alumniA._id).lean();
      assert.equal(mentorAfter.contributionScore, baseScore + 150);
      assert.equal(mentorAfter.impactStats.successfulPlacements, 1);
    });

    it('supports full student career goal CRUD including clearing description and rejects alumni (403)', async () => {
      // Alumni gets 403
      const alumniGetGoals = await request(app)
        .get('/api/goals')
        .set(authHeader(state.alumniAToken));
      assert.equal(alumniGetGoals.status, 403);

      const alumniCreateGoal = await request(app)
        .post('/api/goals')
        .set(authHeader(state.alumniAToken))
        .send({
          title: 'Unauthorized Goal',
          description: 'Should fail',
          targetDate: futureIsoDate(30),
        });
      assert.equal(alumniCreateGoal.status, 403);

      // Student creates goal
      const createRes = await request(app)
        .post('/api/goals')
        .set(authHeader(state.studentAHighToken))
        .send({
          title: 'Master Distributed Systems',
          description: 'Read DDIA and build a Raft prototype',
          targetDate: futureIsoDate(45),
        });
      assert.equal(createRes.status, 201);
      assert.equal(createRes.body.status, 'pending');
      const goalId = createRes.body._id;

      // Student lists goals
      const listRes = await request(app)
        .get('/api/goals')
        .set(authHeader(state.studentAHighToken));
      assert.equal(listRes.status, 200);
      assert.ok(listRes.body.some((g) => g._id.toString() === goalId.toString()));

      // Update status to in-progress
      const inProgressRes = await request(app)
        .put(`/api/goals/${goalId}`)
        .set(authHeader(state.studentAHighToken))
        .send({ status: 'in-progress' });
      assert.equal(inProgressRes.status, 200);
      assert.equal(inProgressRes.body.status, 'in-progress');

      // Update status to completed
      const completedRes = await request(app)
        .put(`/api/goals/${goalId}`)
        .set(authHeader(state.studentAHighToken))
        .send({ status: 'completed' });
      assert.equal(completedRes.status, 200);
      assert.equal(completedRes.body.status, 'completed');

      // Clear description
      const clearDescRes = await request(app)
        .put(`/api/goals/${goalId}`)
        .set(authHeader(state.studentAHighToken))
        .send({ description: '' });
      assert.equal(clearDescRes.status, 200);
      assert.equal(clearDescRes.body.description, '');

      // Delete goal
      const deleteRes = await request(app)
        .delete(`/api/goals/${goalId}`)
        .set(authHeader(state.studentAHighToken));
      assert.equal(deleteRes.status, 200);

      const afterDeleteList = await request(app)
        .get('/api/goals')
        .set(authHeader(state.studentAHighToken));
      assert.equal(afterDeleteList.status, 200);
      assert.equal(
        afterDeleteList.body.some((g) => g._id.toString() === goalId.toString()),
        false
      );
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Chat & Notices Security
  // ---------------------------------------------------------------------------
  describe('7. Chat & Notices Security', () => {
    it('rejects unscoped chat history dumps (400), cross-tenant group reads (403), and editing soft-deleted messages (400)', async () => {
      // No params -> 400 (never dump DB)
      const noParamsRes = await request(app)
        .get('/api/chat/messages')
        .set(authHeader(state.studentAHighToken));
      assert.equal(noParamsRes.status, 400);

      // College B student requesting College A alumni room -> 403
      const crossRoomRes = await request(app)
        .get(`/api/chat/messages?groupId=${state.collegeA._id}_alumni`)
        .set(authHeader(state.studentBToken));
      assert.equal(crossRoomRes.status, 403);

      // Chat request accept flow
      const sendReqRes = await request(app)
        .post('/api/chat/request')
        .set(authHeader(state.studentAHighToken))
        .send({
          receiverId: state.alumniA._id,
          message: 'Hi Bob, can we chat about backend roles?',
        });
      assert.equal(sendReqRes.status, 201);
      const chatReqId = sendReqRes.body._id;

      const acceptReqRes = await request(app)
        .put(`/api/chat/request/${chatReqId}`)
        .set(authHeader(state.alumniAToken))
        .send({ status: 'accepted' });
      assert.equal(acceptReqRes.status, 200);
      assert.equal(acceptReqRes.body.status, 'accepted');

      // Seed 1-to-1 message between studentAHigh & alumniA, plus an unrelated message between College B users
      const dmMessage = await Message.create({
        sender: state.studentAHigh._id,
        receiver: state.alumniA._id,
        groupId: null,
        content: 'Hello mentor!',
      });
      const unrelatedMessage = await Message.create({
        sender: state.studentB._id,
        receiver: state.alumniB._id,
        groupId: null,
        content: 'Private College B message',
      });

      // Scoped 1-to-1 message history returns only messages in the pair
      const historyRes = await request(app)
        .get(`/api/chat/messages?receiverId=${state.alumniA._id}`)
        .set(authHeader(state.studentAHighToken));
      assert.equal(historyRes.status, 200);
      assert.equal(historyRes.body.length, 1);
      assert.equal(historyRes.body[0]._id.toString(), dmMessage._id.toString());
      assert.equal(
        historyRes.body.some(
          (m) => m._id.toString() === unrelatedMessage._id.toString()
        ),
        false
      );

      // Soft-delete the message, then confirm editing a soft-deleted message returns 400
      const deleteMsgRes = await request(app)
        .delete(`/api/chat/message/${dmMessage._id}`)
        .set(authHeader(state.studentAHighToken));
      assert.equal(deleteMsgRes.status, 200);
      assert.equal(deleteMsgRes.body.isDeleted, true);

      const editDeletedRes = await request(app)
        .put(`/api/chat/message/${dmMessage._id}`)
        .set(authHeader(state.studentAHighToken))
        .send({ content: 'Attempting to edit deleted message' });
      assert.equal(editDeletedRes.status, 400);
    });

    it('accepts Opportunity notice type (201) and rejects javascript: externalLink (400)', async () => {
      const oppNotice = await request(app)
        .post('/api/notices')
        .set(authHeader(state.alumniAToken))
        .send({
          title: 'Open Source Fellowship',
          content: 'Summer fellowship open to final-year students.',
          type: 'Opportunity',
          externalLink: 'https://fellowship.example.org/apply',
        });
      assert.equal(oppNotice.status, 201);
      assert.equal(oppNotice.body.type, 'Opportunity');

      const xssNotice = await request(app)
        .post('/api/notices')
        .set(authHeader(state.alumniAToken))
        .send({
          title: 'Malicious Link Notice',
          content: 'Should be rejected',
          type: 'Announcement',
          externalLink: 'javascript:alert(1)',
        });
      assert.equal(xssNotice.status, 400);
    });
  });

  // ---------------------------------------------------------------------------
  // 8. Payment & Donation Verification Security (HMAC + Anti-Replay + Anti-Confusion)
  // ---------------------------------------------------------------------------
  describe('8. Payment & Donation Verification Security', () => {
    it('prevents forged HMACs, ₹1-donation-to-Yearly confusion, plan spoofing, amount tampering, and replay attacks', async () => {
      const subOrderId = 'order_test_sub_monthly_001';
      const donOrderId = 'order_test_don_1inr_001';

      // Seed server-side Payment orders
      await Payment.create({
        userId: state.studentAHigh._id,
        collegeId: state.collegeA._id,
        purpose: 'subscription',
        planId: 'Monthly',
        amount: 199,
        amountInPaise: 19900,
        currency: 'INR',
        razorpayOrderId: subOrderId,
        status: 'created',
      });

      await Payment.create({
        userId: state.studentAHigh._id,
        collegeId: state.collegeA._id,
        purpose: 'donation',
        campaignId: state.campaignAId,
        amount: 1,
        amountInPaise: 100,
        currency: 'INR',
        razorpayOrderId: donOrderId,
        status: 'created',
        message: 'Seed rupee contribution',
      });

      // 1. Forged signature -> 400
      const forgedSubRes = await request(app)
        .post('/api/payment/verify')
        .set(authHeader(state.studentAHighToken))
        .send({
          razorpay_order_id: subOrderId,
          razorpay_payment_id: 'pay_forged_001',
          razorpay_signature: 'a'.repeat(64),
          planId: 'Monthly',
        });
      assert.equal(forgedSubRes.status, 400);

      const forgedDonRes = await request(app)
        .post('/api/donations/verify')
        .set(authHeader(state.studentAHighToken))
        .send({
          razorpay_order_id: donOrderId,
          razorpay_payment_id: 'pay_forged_002',
          razorpay_signature: 'b'.repeat(64),
        });
      assert.equal(forgedDonRes.status, 400);

      // 2. ₹1-donation-to-Yearly confusion attack -> MUST fail (404)
      const confusePayId = 'pay_confuse_don_to_yearly';
      const confuseSig = signRazorpay(donOrderId, confusePayId);
      const confuseRes = await request(app)
        .post('/api/payment/verify')
        .set(authHeader(state.studentAHighToken))
        .send({
          razorpay_order_id: donOrderId,
          razorpay_payment_id: confusePayId,
          razorpay_signature: confuseSig,
          planId: 'Yearly',
        });
      assert.equal(confuseRes.status, 404);

      // Confirm donation order remains untouched ('created') and user got no plan upgrade
      const untouchedDonOrder = await Payment.findOne({
        razorpayOrderId: donOrderId,
      }).lean();
      assert.equal(untouchedDonOrder.status, 'created');

      // 3. Valid HMAC for Monthly order submitted with spoofed { planId: 'Yearly' }
      const userBeforeSub = await User.findById(state.studentAHigh._id).lean();
      const tokensBeforeSub = userBeforeSub.tokens;

      const subPayId = 'pay_sub_monthly_valid_001';
      const subSig = signRazorpay(subOrderId, subPayId);
      const subPayload = {
        razorpay_order_id: subOrderId,
        razorpay_payment_id: subPayId,
        razorpay_signature: subSig,
        planId: 'Yearly', // Spoofed upgrade attempt
      };

      const verifySubRes = await request(app)
        .post('/api/payment/verify')
        .set(authHeader(state.studentAHighToken))
        .send(subPayload);
      assert.equal(verifySubRes.status, 200);
      assert.equal(verifySubRes.body.success, true);
      assert.equal(verifySubRes.body.planName, 'Monthly');
      assert.equal(verifySubRes.body.tokens, tokensBeforeSub + 300);

      const userAfterSub = await User.findById(state.studentAHigh._id).lean();
      assert.equal(userAfterSub.planName, 'Monthly');
      assert.equal(userAfterSub.tokens, tokensBeforeSub + 300);

      // Replaying exact same subscription verification payload -> MUST fail (409)
      const replaySubRes = await request(app)
        .post('/api/payment/verify')
        .set(authHeader(state.studentAHighToken))
        .send(subPayload);
      assert.equal(replaySubRes.status, 409);

      const userAfterReplay = await User.findById(state.studentAHigh._id).lean();
      assert.equal(userAfterReplay.tokens, tokensBeforeSub + 300);

      // 4. Valid HMAC for ₹1 donation submitted with tampered { amount: 9999999 }
      const campaignBefore = await Campaign.findById(state.campaignAId).lean();
      const raisedBefore = campaignBefore.raisedAmount;

      const donPayId = 'pay_don_1inr_valid_001';
      const donSig = signRazorpay(donOrderId, donPayId);
      const donPayload = {
        razorpay_order_id: donOrderId,
        razorpay_payment_id: donPayId,
        razorpay_signature: donSig,
        amount: 9999999, // Tampered amount
      };

      const verifyDonRes = await request(app)
        .post('/api/donations/verify')
        .set(authHeader(state.studentAHighToken))
        .send(donPayload);
      assert.equal(verifyDonRes.status, 201);
      assert.equal(verifyDonRes.body.success, true);
      assert.equal(verifyDonRes.body.donation.amount, 1);

      const savedDonation = await Donation.findOne({ orderId: donOrderId }).lean();
      assert.ok(savedDonation);
      assert.equal(savedDonation.amount, 1);

      const campaignAfter = await Campaign.findById(state.campaignAId).lean();
      assert.equal(campaignAfter.raisedAmount, raisedBefore + 1);

      // Replaying exact same donation verification payload -> MUST fail (409)
      const replayDonRes = await request(app)
        .post('/api/donations/verify')
        .set(authHeader(state.studentAHighToken))
        .send(donPayload);
      assert.equal(replayDonRes.status, 409);

      const campaignAfterReplay = await Campaign.findById(state.campaignAId).lean();
      assert.equal(campaignAfterReplay.raisedAmount, raisedBefore + 1);
      assert.equal(await Donation.countDocuments({ orderId: donOrderId }), 1);

      // Verify superAdmin analytics & collegeAdmin stats accurately aggregate the verified ₹199 subscription & ₹1 donation
      const postPaymentAnalytics = await request(app)
        .get('/api/analytics')
        .set(authHeader(state.superAdminToken));
      assert.equal(postPaymentAnalytics.status, 200);
      assert.equal(postPaymentAnalytics.body.revenue.allTime, 199);
      assert.equal(postPaymentAnalytics.body.donations.total, 1);
      const latestBucket =
        postPaymentAnalytics.body.monthlyRevenueSeries[
          postPaymentAnalytics.body.monthlyRevenueSeries.length - 1
        ];
      assert.equal(latestBucket.subscriptions, 199);
      assert.equal(latestBucket.donations, 1);
      assert.equal(latestBucket.total, 200);

      const postDonationCollegeStats = await request(app)
        .get('/api/college-admin/stats')
        .set(authHeader(state.adminAToken));
      assert.equal(postDonationCollegeStats.status, 200);
      assert.equal(postDonationCollegeStats.body.totalDonations, 1);
    });
  });

  // ---------------------------------------------------------------------------
  // 9. AI Career Tools Safety
  // ---------------------------------------------------------------------------
  describe('9. AI Career Tools Safety', () => {
    it('returns 503 on POST /api/ai/career-roadmap when OPENAI_API_KEY is unset without deducting tokens', async () => {
      assert.equal(process.env.OPENAI_API_KEY, undefined);

      const userBefore = await User.findById(state.studentAHigh._id).lean();
      const tokensBefore = userBefore.tokens;
      const callsBefore = userBefore.aiCallsToday || 0;

      const res = await request(app)
        .post('/api/ai/career-roadmap')
        .set(authHeader(state.studentAHighToken))
        .send({ goal: 'Become a Principal Distributed Systems Engineer' });

      assert.equal(res.status, 503);
      assert.equal(res.body.errorCode, 'OPENAI_UNCONFIGURED');

      // Role segregation: Student cannot call alumni-only Career Switcher; Alumni cannot call student-only Career Assistant
      const studentSwitchRes = await request(app)
        .post('/api/ai/career-switch')
        .set(authHeader(state.studentAHighToken))
        .send({ currentRole: 'Intern', targetRole: 'Backend Engineer' });
      assert.equal(studentSwitchRes.status, 403);

      const alumniAssistantRes = await request(app)
        .post('/api/ai/career-roadmap')
        .set(authHeader(state.alumniAToken))
        .send({ goal: 'Staff Engineer' });
      assert.equal(alumniAssistantRes.status, 403);

      const userAfter = await User.findById(state.studentAHigh._id).lean();
      assert.equal(userAfter.tokens, tokensBefore);
      assert.equal(userAfter.aiCallsToday || 0, callsBefore);
    });

    it('reserves and refunds tokens cleanly even on legacy documents with string tokens, missing aiCallsToday, or string lastUsedAI', async () => {
      const { reserveAiUsage, refundAiUsage } = await import(
        '../src/controllers/aiController.js'
      );

      // 1. Legacy string tokens ("350") + string lastUsedAI + missing aiCallsToday
      await User.collection.updateOne(
        { _id: state.studentAHigh._id },
        {
          $set: { tokens: '350', lastUsedAI: new Date().toISOString() },
          $unset: { aiCallsToday: '' },
        }
      );

      const reserved1 = await reserveAiUsage(state.studentAHigh._id, 1);
      assert.equal(reserved1.tokens, 349);
      assert.equal(reserved1.aiCallsToday, 1);

      // 2. Refund restores token and decrements daily count
      await refundAiUsage(state.studentAHigh._id, 1);
      const afterRefund = await User.findById(state.studentAHigh._id).lean();
      assert.equal(afterRefund.tokens, 350);
      assert.equal(afterRefund.aiCallsToday, 0);

      // 3. Zero-token user returns 403 INSUFFICIENT_TOKENS with remainingTokens: 0
      await User.findByIdAndUpdate(state.studentAHigh._id, { tokens: 0, aiCallsToday: 0 });
      await assert.rejects(
        () => reserveAiUsage(state.studentAHigh._id, 1),
        (err) =>
          err.statusCode === 403 &&
          err.errorCode === 'INSUFFICIENT_TOKENS' &&
          err.remainingTokens === 0
      );

      // Restore student tokens
      await User.findByIdAndUpdate(state.studentAHigh._id, {
        tokens: 350,
        aiCallsToday: 0,
        lastUsedAI: null,
      });
    });
  });

  // ---------------------------------------------------------------------------
  // 10. Super Admin Seed & Rotation Security
  // ---------------------------------------------------------------------------
  describe('10. Super Admin Seed & Rotation Security', () => {
    it('never overwrites Super Admin by default, blocks weak boot rotation, and rotates safely when SUPER_ADMIN_RESET_ON_BOOT=true', async () => {
      const prevEmail = process.env.SUPER_ADMIN_EMAIL;
      const prevPass = process.env.SUPER_ADMIN_PASSWORD;
      const prevReset = process.env.SUPER_ADMIN_RESET_ON_BOOT;

      try {
        // 1. Default boot (SUPER_ADMIN_RESET_ON_BOOT unset) must NOT overwrite existing Super Admin password
        process.env.SUPER_ADMIN_EMAIL = 'superadmin@campusnexus.tech';
        process.env.SUPER_ADMIN_PASSWORD = 'ShouldNotApply!2026';
        delete process.env.SUPER_ADMIN_RESET_ON_BOOT;

        await seedSuperAdmin();

        const unchangedLogin = await request(app).post('/api/auth/login').send({
          email: 'superadmin@campusnexus.tech',
          password: 'SuperPassword123!',
        });
        assert.equal(unchangedLogin.status, 200);
        const tokenBeforeRotation = unchangedLogin.body.token;
        const issuedAtMs = Date.now();

        // 2. Weak password must be refused even when SUPER_ADMIN_RESET_ON_BOOT=true
        process.env.SUPER_ADMIN_RESET_ON_BOOT = 'true';
        process.env.SUPER_ADMIN_PASSWORD = 'Password@123';
        await seedSuperAdmin();

        const stillOriginalLogin = await request(app).post('/api/auth/login').send({
          email: 'superadmin@campusnexus.tech',
          password: 'SuperPassword123!',
        });
        assert.equal(stillOriginalLogin.status, 200);

        // Simulate lockout state before valid rotation
        await User.findByIdAndUpdate(state.superAdmin._id, {
          $set: {
            failedLoginAttempts: 5,
            lockUntil: new Date(Date.now() + 15 * 60 * 1000),
          },
        });

        // Wait beyond 1s JWT iat grace window so passwordChangedAt invalidates tokenBeforeRotation
        const waitMs = Math.max(0, 1250 - (Date.now() - issuedAtMs));
        if (waitMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }

        // 3. Valid strong password with SUPER_ADMIN_RESET_ON_BOOT=true rotates, unlocks, and invalidates prior JWTs
        process.env.SUPER_ADMIN_PASSWORD = 'RotatedSuperAdmin!2026';
        await seedSuperAdmin();

        const rotatedDoc = await User.findById(state.superAdmin._id).select(
          '+failedLoginAttempts +lockUntil'
        );
        assert.equal(rotatedDoc.failedLoginAttempts, 0);
        assert.equal(rotatedDoc.lockUntil, null);
        const changedAtAfterFirstRotate = rotatedDoc.passwordChangedAt?.getTime();
        assert.ok(changedAtAfterFirstRotate);

        // Old token is now rejected with 401
        const staleSuperProfile = await request(app)
          .get('/api/users/profile')
          .set(authHeader(tokenBeforeRotation));
        assert.equal(staleSuperProfile.status, 401);

        // Old password fails, new password succeeds
        const oldSuperLogin = await request(app).post('/api/auth/login').send({
          email: 'superadmin@campusnexus.tech',
          password: 'SuperPassword123!',
        });
        assert.equal(oldSuperLogin.status, 401);

        const newSuperLogin = await request(app).post('/api/auth/login').send({
          email: 'superadmin@campusnexus.tech',
          password: 'RotatedSuperAdmin!2026',
        });
        assert.equal(newSuperLogin.status, 200);
        assert.ok(newSuperLogin.body.token);

        // 4. Re-running boot with the same already-active password skips unnecessary re-save
        await seedSuperAdmin();
        const afterNoopDoc = await User.findById(state.superAdmin._id);
        assert.equal(
          afterNoopDoc.passwordChangedAt?.getTime(),
          changedAtAfterFirstRotate
        );
      } finally {
        if (prevEmail === undefined) delete process.env.SUPER_ADMIN_EMAIL;
        else process.env.SUPER_ADMIN_EMAIL = prevEmail;

        if (prevPass === undefined) delete process.env.SUPER_ADMIN_PASSWORD;
        else process.env.SUPER_ADMIN_PASSWORD = prevPass;

        if (prevReset === undefined) delete process.env.SUPER_ADMIN_RESET_ON_BOOT;
        else process.env.SUPER_ADMIN_RESET_ON_BOOT = prevReset;
      }
    });
  });

  // ---------------------------------------------------------------------------
  // 11. Regression Guards: Auth Error Metadata, Multi-User Onboarding & Hardening
  // ---------------------------------------------------------------------------
  describe('11. Regression Guards: Auth Error Metadata, Onboarding & Hardening', () => {
    it('returns retryAfterSeconds & lockedUntil on 423 lockout and ACCOUNT_SUSPENDED on 403', async () => {
      const signupRes = await request(app).post('/api/auth/signup').send({
        name: 'Lock Meta User',
        email: 'lockmeta+user@alpha.tech',
        password: 'StrongPass!2026',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(signupRes.status, 201);
      const userId = signupRes.body._id;
      const userToken = signupRes.body.token;

      // Trigger 5 failed logins -> 423 with structured retry metadata
      let lockRes;
      for (let i = 1; i <= 5; i += 1) {
        lockRes = await request(app).post('/api/auth/login').send({
          email: 'lockmeta+user@alpha.tech',
          password: `WrongMeta!${i}00`,
        });
      }
      assert.equal(lockRes.status, 423);
      assert.equal(typeof lockRes.body.retryAfterSeconds, 'number');
      assert.ok(lockRes.body.retryAfterSeconds > 0);
      assert.ok(lockRes.body.lockedUntil);

      // Block user -> 403 login and 403 protected route both expose ACCOUNT_SUSPENDED
      const blockRes = await request(app)
        .put(`/api/users/${userId}/block`)
        .set(authHeader(state.adminAToken));
      assert.equal(blockRes.status, 200);

      const blockedLogin = await request(app).post('/api/auth/login').send({
        email: 'lockmeta+user@alpha.tech',
        password: 'StrongPass!2026',
      });
      assert.equal(blockedLogin.status, 403);
      assert.equal(blockedLogin.body.errorCode, 'ACCOUNT_SUSPENDED');

      const blockedProfile = await request(app)
        .get('/api/users/profile')
        .set(authHeader(userToken));
      assert.equal(blockedProfile.status, 403);
      assert.equal(blockedProfile.body.errorCode, 'ACCOUNT_SUSPENDED');

      await request(app)
        .delete(`/api/users/${userId}`)
        .set(authHeader(state.adminAToken));
    });

    it('allows multiple users to sign up under an already-pending college request and links all on approval', async () => {
      const firstRes = await request(app).post('/api/auth/signup').send({
        name: 'Delta Student One',
        email: 'delta1@delta.tech',
        password: 'StrongPass!2026',
        role: 'student',
        collegeId: 'other',
        pendingCollege: 'Delta Institute of Design',
        pendingCollegeAddress: 'Jaipur, India',
      });
      assert.equal(firstRes.status, 201);
      assert.equal(firstRes.body.collegeRequestPending, true);

      // Second student from the same pending college must succeed without creating a duplicate CollegeRequest
      const secondRes = await request(app).post('/api/auth/signup').send({
        name: 'Delta Student Two',
        email: 'delta2@delta.tech',
        password: 'StrongPass!2026',
        role: 'student',
        collegeId: 'other',
        pendingCollege: 'Delta Institute of Design',
        pendingCollegeAddress: 'Jaipur, India',
      });
      assert.equal(secondRes.status, 201);
      assert.equal(secondRes.body.collegeRequestPending, true);

      // Approve single pending request and verify BOTH students get linked
      const superLogin = await request(app).post('/api/auth/login').send({
        email: 'superadmin@campusnexus.tech',
        password: 'RotatedSuperAdmin!2026',
      });
      assert.equal(superLogin.status, 200);
      const freshSuperToken = superLogin.body.token;

      const reqList = await request(app)
        .get('/api/super/requests')
        .set(authHeader(freshSuperToken));
      const deltaReqs = reqList.body.filter(
        (r) => r.collegeName === 'Delta Institute of Design'
      );
      assert.equal(deltaReqs.length, 1);

      const approveRes = await request(app)
        .put(`/api/super/requests/${deltaReqs[0]._id}/approve`)
        .set(authHeader(freshSuperToken));
      assert.equal(approveRes.status, 200);
      const newCollegeId = approveRes.body.college._id.toString();

      const [u1, u2] = await Promise.all([
        User.findById(firstRes.body._id).lean(),
        User.findById(secondRes.body._id).lean(),
      ]);
      assert.equal(u1.collegeId?.toString(), newCollegeId);
      assert.equal(u2.collegeId?.toString(), newCollegeId);
      assert.equal(u1.pendingCollege, '');
      assert.equal(u2.pendingCollege, '');
    });

    it('blocks unset CGPA on minCGPA drives, blocks verify-request replay/farming, and returns users on superAdmin search', async () => {
      // Student with NO cgpa set cannot bypass minCGPA drive
      const unsetCgpaRes = await request(app).post('/api/auth/signup').send({
        name: 'Unset CGPA Student',
        email: 'unsetcgpa@alpha.tech',
        password: 'StrongPass!2026',
        role: 'student',
        collegeId: state.collegeA._id,
      });
      assert.equal(unsetCgpaRes.status, 201);

      const bypassApply = await request(app)
        .post(`/api/drives/${state.driveAId}/apply`)
        .set(authHeader(unsetCgpaRes.body.token));
      assert.equal(bypassApply.status, 400);

      // Already-verified alumni cannot re-submit verify-request to farm +25 points
      const replayVerifyReq = await request(app)
        .post('/api/users/verify-request')
        .set(authHeader(state.alumniAToken))
        .send({ college: 'Alpha Institute of Technology', graduationYear: 2020 });
      assert.equal(replayVerifyReq.status, 400);

      // superAdmin search returns matching platform users
      const superLogin = await request(app).post('/api/auth/login').send({
        email: 'superadmin@campusnexus.tech',
        password: 'RotatedSuperAdmin!2026',
      });
      assert.equal(superLogin.status, 200);
      const searchRes = await request(app)
        .get('/api/search?q=Alice')
        .set(authHeader(superLogin.body.token));
      assert.equal(searchRes.status, 200);
      assert.ok(
        Array.isArray(searchRes.body.users) && searchRes.body.users.length >= 1,
        'Expected superAdmin search to return matching users'
      );

      await request(app)
        .delete(`/api/users/${unsetCgpaRes.body._id}`)
        .set(authHeader(state.adminAToken));
    });
  });
});
