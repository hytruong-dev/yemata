import assert from 'node:assert/strict';
import { io, Socket } from 'socket.io-client';
import { Pool } from 'pg';
import Redis from 'ioredis';
import { loadMonorepoEnv } from '../src/infrastructure/database/load-env';

loadMonorepoEnv();

const BASE_URL = 'http://127.0.0.1:4000';
const API_URL = `${BASE_URL}/api`;

interface ApiResult<T = any> {
  status: number;
  data: T;
  headers: Headers;
}

async function req<T = any>(
  method: string,
  path: string,
  opts?: { token?: string; body?: unknown; isRoot?: boolean },
): Promise<ApiResult<T>> {
  const url = `${opts?.isRoot ? BASE_URL : API_URL}${path}`;
  const headers: Record<string, string> = {};
  if (opts?.token) headers['Authorization'] = `Bearer ${opts.token}`;
  if (opts?.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(url, {
    method,
    headers,
    body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });

  const text = await res.text();
  let data: any = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // non-json response
  }
  return { status: res.status, data, headers: res.headers };
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

let passed = 0;
let failed = 0;
const failures: Array<{ name: string; error: string }> = [];

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✅ ${name}`);
  } catch (err: any) {
    failed += 1;
    const msg = err?.stack || err?.message || String(err);
    failures.push({ name, error: msg });
    console.error(`  ❌ ${name}\n     ${err?.message || err}`);
  }
}

async function createVerifiedUser(params: {
  phone: string;
  displayName: string;
  birthDate: string;
  gender: 'male' | 'female' | 'other';
  kycSelfieUrl?: string;
}) {
  const otpReq = await req('POST', '/auth/otp/request', { body: { phone: params.phone } });
  assert.equal(otpReq.status, 201, `OTP request failed: ${JSON.stringify(otpReq.data)}`);
  const otpCode = otpReq.data.devOtp;
  assert.ok(otpCode, 'Expected devOtp in development mode');

  const verify = await req('POST', '/auth/otp/verify', {
    body: { phone: params.phone, code: otpCode },
  });
  assert.equal(verify.status, 201, `OTP verify failed: ${JSON.stringify(verify.data)}`);
  assert.ok(verify.headers.get('set-cookie')?.includes('access_token='), 'Expected HttpOnly cookie');

  const challenge = await req('GET', '/auth/kyc-challenge', { token: verify.data.accessToken });
  assert.equal(challenge.status, 200);

  const kyc = await req('POST', '/auth/verify-age-kyc', {
    token: verify.data.accessToken,
    body: {
      birthDate: params.birthDate,
      displayName: params.displayName,
      gender: params.gender,
      gpsConsent: true,
      kycConsent: true,
      kycGesture: challenge.data.gesture,
      ...(params.kycSelfieUrl ? { kycSelfieUrl: params.kycSelfieUrl } : {}),
    },
  });
  assert.equal(kyc.status, 201, `KYC verify failed: ${JSON.stringify(kyc.data)}`);

  return {
    userId: kyc.data.user.id as string,
    accessToken: kyc.data.accessToken as string,
    refreshToken: kyc.data.refreshToken as string,
  };
}

async function waitForServerReady() {
  for (let i = 0; i < 15; i++) {
    try {
      const h = await req('GET', '/health', { isRoot: true });
      if (h.status === 200 && h.data?.status === 'ok') return;
    } catch {
      // wait for nest watch reload
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error('API server not reachable on http://127.0.0.1:4000');
}

async function main() {
  await waitForServerReady();

  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL!;
  const pool = new Pool({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });
  const redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT || 6379),
  });

  const createdUserIds: string[] = [];
  const createdTestPhones = [
    '+84909990001',
    '+84909990002',
    '+84909990003',
    '+84909990004',
    '+84909990005',
    '+84909990006',
  ];
  const createdGoogleEmail = 'e2e.google.test@yemata.local';

  // Clean up leftover test data from any previous aborted run
  await pool.query(`DELETE FROM users WHERE phone = ANY($1::text[]) OR email = $2`, [
    createdTestPhones,
    createdGoogleEmail,
  ]);
  for (const ph of createdTestPhones) {
    await redis.del(`zomate:auth:underage:${ph}`);
  }

  let userA!: { userId: string; accessToken: string; refreshToken: string };
  let userB!: { userId: string; accessToken: string; refreshToken: string };
  let userC!: { userId: string; accessToken: string; refreshToken: string };
  let userD!: { userId: string; accessToken: string; refreshToken: string };
  let googleUser!: { userId: string; accessToken: string; refreshToken: string };

  let matchId = '';
  let tableId = '';
  let shareToken = '';
  let selectedVenueId = '';
  let socketA: Socket | null = null;
  let socketB: Socket | null = null;

  try {
    console.log('\n🧪 1. HEALTH, READINESS & SWAGGER');
    await test('GET /health returns 200 ok with fastify adapter', async () => {
      const r = await req('GET', '/health', { isRoot: true });
      assert.equal(r.status, 200);
      assert.equal(r.data.status, 'ok');
      assert.equal(r.data.adapter, 'fastify');
    });

    await test('GET /ready returns 200 ready with Supabase PostGIS + Redis UP', async () => {
      const r = await req('GET', '/ready', { isRoot: true });
      assert.equal(r.status, 200);
      assert.equal(r.data.status, 'ready');
      assert.equal(r.data.dependencies.postgresPostgis, 'up');
      assert.equal(r.data.dependencies.redis, 'up');
    });

    await test('GET /api/docs returns 200 Swagger UI', async () => {
      const r = await req('GET', '/docs');
      assert.equal(r.status, 200);
    });

    console.log('\n🧪 2. AUTH, 18+ GATE, KYC & TOKEN ROTATION');
    await test('Unauthenticated GET /api/profile/me returns 401 with AUTH_TOKEN_MISSING code & requestId', async () => {
      const r = await req('GET', '/profile/me');
      assert.equal(r.status, 401);
      assert.equal(r.data.code, 'AUTH_TOKEN_MISSING');
      assert.ok(r.data.requestId, 'Expected requestId in error payload');
      assert.ok(r.data.detail, 'Expected specific detail in error payload');
    });

    await test('POST /auth/otp/request rejects invalid VN phone with 400 VALIDATION_FAILED & field errors', async () => {
      const r = await req('POST', '/auth/otp/request', { body: { phone: '12345' } });
      assert.equal(r.status, 400);
      assert.equal(r.data.code, 'VALIDATION_FAILED');
      assert.ok(Array.isArray(r.data.errors) && r.data.errors[0].path === 'phone');
    });

    await test('POST /auth/otp/verify rejects wrong OTP with 401 AUTH_OTP_INVALID', async () => {
      await req('POST', '/auth/otp/request', { body: { phone: '0909990005' } });
      const r = await req('POST', '/auth/otp/verify', {
        body: { phone: '0909990005', code: '000000' },
      });
      assert.equal(r.status, 401);
      assert.equal(r.data.code, 'AUTH_OTP_INVALID');
    });

    await test('Underage (<18) blocked at verify-age-kyc (403) & subsequent OTP blocked (403)', async () => {
      const otp = await req('POST', '/auth/otp/request', { body: { phone: '0909990005' } });
      const ver = await req('POST', '/auth/otp/verify', {
        body: { phone: '0909990005', code: otp.data.devOtp },
      });
      createdUserIds.push(ver.data.user.id);

      // Before age verification -> protected endpoint returns 403 AGE_VERIFICATION_REQUIRED
      const blockedMe = await req('GET', '/profile/me', { token: ver.data.accessToken });
      assert.equal(blockedMe.status, 403);
      assert.equal(blockedMe.data.code, 'AGE_VERIFICATION_REQUIRED');

      // Underage birthDate (16 years old)
      const underage = await req('POST', '/auth/verify-age-kyc', {
        token: ver.data.accessToken,
        body: { birthDate: '2010-05-01', gpsConsent: true, kycConsent: true },
      });
      assert.equal(underage.status, 403);
      assert.equal(underage.data.code, 'UNDERAGE_BLOCKED');

      // Subsequent OTP request is blocked
      const otpBlocked = await req('POST', '/auth/otp/request', { body: { phone: '0909990005' } });
      assert.equal(otpBlocked.status, 403);
    });

    await test('GPS consent=false rejected at verify-age-kyc (400 Decree 13)', async () => {
      const otp = await req('POST', '/auth/otp/request', { body: { phone: '0909990001' } });
      const ver = await req('POST', '/auth/otp/verify', {
        body: { phone: '0909990001', code: otp.data.devOtp },
      });
      createdUserIds.push(ver.data.user.id);
      const r = await req('POST', '/auth/verify-age-kyc', {
        token: ver.data.accessToken,
        body: { birthDate: '1998-06-15', gpsConsent: false, kycConsent: true },
      });
      assert.equal(r.status, 400);
    });

    await test('Hybrid Face KYC Gate: browse profile allowed before KYC, interactive actions blocked (403), Risk Re-verify on avatar change, 2-step Liveness unlocks', async () => {
      // Fresh user C verifies OTP + 18+ DOB WITHOUT selfie yet -> can browse profile, CANNOT use Lên Đèn / Swipe / Tables
      const otpC = await req('POST', '/auth/otp/request', { body: { phone: '0909990003' } });
      assert.equal(otpC.status, 201);
      const verC = await req('POST', '/auth/otp/verify', {
        body: { phone: '0909990003', code: otpC.data.devOtp },
      });
      assert.equal(verC.status, 201);
      assert.equal(verC.data.requiresFaceKyc, true);
      assert.equal(verC.data.requiresOnboarding, true);
      createdUserIds.push(verC.data.user.id);

      const ageOnlyC = await req('POST', '/auth/verify-age-kyc', {
        token: verC.data.accessToken,
        body: {
          birthDate: '1997-10-10',
          displayName: 'Hoang Nam Test',
          gender: 'male',
          gpsConsent: true,
          kycConsent: true,
        },
      });
      assert.equal(ageOnlyC.status, 201);
      assert.equal(ageOnlyC.data.kycVerified, false);
      assert.equal(ageOnlyC.data.requiresFaceKyc, true);

      // Browsing profile & UI works cleanly without stacked 403 toasts!
      const browseMe = await req('GET', '/profile/me', { token: ageOnlyC.data.accessToken });
      assert.equal(browseMe.status, 200);
      assert.equal(browseMe.data.isKycVerified, false);
      assert.equal(browseMe.data.requiresFaceKyc, true);

      // Interactive actions strictly blocked by KycVerifiedGuard -> 403 AUTH_KYC_REQUIRED
      const blockedLive = await req('POST', '/sessions/live', {
        token: ageOnlyC.data.accessToken,
        body: {
          timeSlot: 'now',
          vibeCategory: 'seafood_street',
          billPolicy: 'campuchia',
          lat: 10.794,
          lng: 106.699,
        },
      });
      assert.equal(blockedLive.status, 403);
      assert.equal(blockedLive.data.code, 'AUTH_KYC_REQUIRED');

      const blockedTable = await req('POST', '/tables', {
        token: ageOnlyC.data.accessToken,
        body: {
          title: 'Test table blocked before KYC',
          venueNameCustom: 'Ốc Khánh',
          lat: 10.794,
          lng: 106.699,
          maxSlots: 2,
        },
      });
      assert.equal(blockedTable.status, 403);
      assert.equal(blockedTable.data.code, 'AUTH_KYC_REQUIRED');

      // Start Face Liveness session -> returns 2 randomized steps
      const livSession = await req('POST', '/auth/kyc-liveness/session', {
        token: ageOnlyC.data.accessToken,
      });
      assert.equal(livSession.status, 201);
      assert.ok(livSession.data.sessionId);
      assert.equal(livSession.data.steps.length, 2);

      // Spoof attempt #1: gallery upload (capturedViaCamera=false) -> 400
      const spoofGallery = await req('POST', '/auth/kyc-liveness/verify', {
        token: ageOnlyC.data.accessToken,
        body: {
          sessionId: livSession.data.sessionId,
          selfieUrl: 'https://cdn.example.com/selfie-c.jpg',
          completedSteps: livSession.data.steps.map((s: any) => s.code),
          capturedViaCamera: false,
          faceDetected: true,
          livenessFramesCount: 10,
          motionScore: 0.4,
        },
      });
      assert.equal(spoofGallery.status, 400);

      // Spoof attempt #2: missing one of the server-issued steps -> 400 KYC_LIVENESS_FAILED
      const spoofSteps = await req('POST', '/auth/kyc-liveness/verify', {
        token: ageOnlyC.data.accessToken,
        body: {
          sessionId: livSession.data.sessionId,
          selfieUrl: 'https://cdn.example.com/selfie-c.jpg',
          completedSteps: [livSession.data.steps[0].code, 'wrong_step_code'],
          capturedViaCamera: true,
          faceDetected: true,
          livenessFramesCount: 10,
          motionScore: 0.4,
        },
      });
      assert.equal(spoofSteps.status, 400);
      assert.equal(spoofSteps.data.code, 'KYC_LIVENESS_FAILED');

      // Valid live camera Face Liveness -> 201 & unlocks interactive features!
      const livOk = await req('POST', '/auth/kyc-liveness/verify', {
        token: ageOnlyC.data.accessToken,
        body: {
          sessionId: livSession.data.sessionId,
          selfieUrl: 'https://cdn.example.com/selfie-c.jpg',
          completedSteps: livSession.data.steps.map((s: any) => s.code),
          capturedViaCamera: true,
          faceDetected: true,
          livenessFramesCount: 10,
          motionScore: 0.42,
          kycConsent: true,
          gpsConsent: true,
        },
      });
      assert.equal(livOk.status, 201, `Liveness verify failed: ${JSON.stringify(livOk.data)}`);
      assert.equal(livOk.data.livenessPassed, true);
      assert.equal(livOk.data.kycVerified, true);
      assert.equal(livOk.data.requiresFaceKyc, false);
      assert.equal(livOk.data.kycReverifyRequired, false);
      assert.equal(livOk.data.requiresOnboarding, false);
      assert.equal(livOk.data.user.trustScore, 100);

      // Replay same sessionId -> 400 KYC_LIVENESS_SESSION_EXPIRED
      const replay = await req('POST', '/auth/kyc-liveness/verify', {
        token: livOk.data.accessToken,
        body: {
          sessionId: livSession.data.sessionId,
          selfieUrl: 'https://cdn.example.com/selfie-c.jpg',
          completedSteps: livSession.data.steps.map((s: any) => s.code),
          capturedViaCamera: true,
          faceDetected: true,
          livenessFramesCount: 10,
          motionScore: 0.42,
        },
      });
      assert.equal(replay.status, 400);
      assert.equal(replay.data.code, 'KYC_LIVENESS_SESSION_EXPIRED');

      // Risk-Based Re-verify Trigger: changing avatar flags kycReverifyRequired='avatar_changed'
      const avatarChanged = await req('PATCH', '/profile/me', {
        token: livOk.data.accessToken,
        body: { avatarUrl: 'https://cdn.example.com/new-avatar-c.jpg' },
      });
      assert.equal(avatarChanged.status, 200);
      assert.equal(avatarChanged.data.kycReverifyRequired, true);
      assert.equal(avatarChanged.data.kycReverifyReason, 'avatar_changed');

      const blockedReverify = await req('POST', '/sessions/live', {
        token: livOk.data.accessToken,
        body: {
          timeSlot: 'now',
          vibeCategory: 'seafood_street',
          billPolicy: 'campuchia',
          lat: 10.794,
          lng: 106.699,
        },
      });
      assert.equal(blockedReverify.status, 403);
      assert.equal(blockedReverify.data.code, 'KYC_REVERIFY_REQUIRED');

      // Quick Re-verify clears risk flag and restores 1-tap Lên Đèn
      const reverifySess = await req('POST', '/auth/kyc-liveness/session', {
        token: livOk.data.accessToken,
      });
      const reverifyOk = await req('POST', '/auth/kyc-liveness/verify', {
        token: livOk.data.accessToken,
        body: {
          sessionId: reverifySess.data.sessionId,
          selfieUrl: 'https://cdn.example.com/selfie-c-reverify.jpg',
          completedSteps: reverifySess.data.steps.map((s: any) => s.code),
          capturedViaCamera: true,
          faceDetected: true,
          livenessFramesCount: 6,
          motionScore: 0.35,
        },
      });
      assert.equal(reverifyOk.status, 201);
      assert.equal(reverifyOk.data.kycReverifyRequired, false);
      assert.equal(reverifyOk.data.trustScoreBonusApplied, 0);

      userC = {
        userId: reverifyOk.data.user.id,
        accessToken: reverifyOk.data.accessToken,
        refreshToken: reverifyOk.data.refreshToken,
      };
    });

    await test('Create verified users A, B, D (all Face KYC=100 under Hard Gate)', async () => {
      userA = await createVerifiedUser({
        phone: '0909990001',
        displayName: 'Minh Khoa Test',
        birthDate: '1998-06-15',
        gender: 'male',
        kycSelfieUrl: 'https://cdn.example.com/selfie-a.jpg',
      });
      userB = await createVerifiedUser({
        phone: '0909990002',
        displayName: 'Lan Anh Test',
        birthDate: '1999-03-20',
        gender: 'female',
        kycSelfieUrl: 'https://cdn.example.com/selfie-b.jpg',
      });
      userD = await createVerifiedUser({
        phone: '0909990004',
        displayName: 'Thu Ha Test',
        birthDate: '2000-01-12',
        gender: 'female',
        kycSelfieUrl: 'https://cdn.example.com/selfie-d.jpg',
      });
      createdUserIds.push(userB.userId, userD.userId);
    });

    await test('POST /auth/refresh rotates refresh token and revokes old one (401 on reuse)', async () => {
      const oldRefresh = userA.refreshToken;
      const r1 = await req('POST', '/auth/refresh', { body: { refreshToken: oldRefresh } });
      assert.equal(r1.status, 201);
      assert.ok(r1.data.accessToken);
      assert.notEqual(r1.data.refreshToken, oldRefresh);
      userA.accessToken = r1.data.accessToken;
      userA.refreshToken = r1.data.refreshToken;

      const reuse = await req('POST', '/auth/refresh', { body: { refreshToken: oldRefresh } });
      assert.equal(reuse.status, 401);
    });

    await test('POST /auth/google (real tokeninfo or dev fallback) + POST /auth/logout', async () => {
      const hasRealGoogleClient = Boolean((process.env.GOOGLE_CLIENT_ID ?? '').trim());
      const g = await req('POST', '/auth/google', {
        body: {
          idToken: 'fake-google-id-token-e2e-test-123456',
          email: createdGoogleEmail,
          displayName: 'Google E2E',
        },
      });

      if (hasRealGoogleClient) {
        // With GOOGLE_CLIENT_ID set, fake Google ID tokens MUST be rejected by Google tokeninfo (401)
        assert.equal(g.status, 401, `Expected 401 for fake Google token, got ${g.status}`);

        // Provision a fresh pre-DOB user via OTP (0909990006) to test pre-DOB KYC Handoff, Logout & Delete
        const otp6 = await req('POST', '/auth/otp/request', { body: { phone: '0909990006' } });
        assert.equal(otp6.status, 201);
        const ver6 = await req('POST', '/auth/otp/verify', {
          body: { phone: '0909990006', code: otp6.data.devOtp },
        });
        assert.equal(ver6.status, 201);
        createdUserIds.push(ver6.data.user.id);
        googleUser = {
          userId: ver6.data.user.id,
          accessToken: ver6.data.accessToken,
          refreshToken: ver6.data.refreshToken,
        };
      } else {
        assert.equal(g.status, 201);
        createdUserIds.push(g.data.user.id);
        googleUser = {
          userId: g.data.user.id,
          accessToken: g.data.accessToken,
          refreshToken: g.data.refreshToken,
        };
      }

      const out = await req('POST', '/auth/logout', {
        token: googleUser.accessToken,
        body: { refreshToken: googleUser.refreshToken },
      });
      assert.equal(out.status, 201);

      // Revoked refresh token must fail
      const failRefresh = await req('POST', '/auth/refresh', {
        body: { refreshToken: googleUser.refreshToken },
      });
      assert.equal(failRefresh.status, 401);
    });

    console.log('\n🧪 3. PROFILE (HỒ SƠ THẦN CỒN & XÓA VĨNH VIỄN)');
    await test('GET /profile/me returns KYC=true, trustScore=100, isAdultVerified=true & legalWarnings', async () => {
      const r = await req('GET', '/profile/me', { token: userA.accessToken });
      assert.equal(r.status, 200);
      assert.equal(r.data.isAdultVerified, true);
      assert.equal(r.data.isKycVerified, true);
      assert.equal(r.data.trustScore, 100);
      assert.ok(r.data.legalWarnings.UNDER_18);
    });

    await test('Media Upload (PNG/JPEG + reject invalid bytes) & Desktop KYC QR Handoff flow', async () => {
      // Minimal valid 1x1 PNG buffer
      const pngBytes = Buffer.from(
        '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea73581840000000049454e44ae426082',
        'hex',
      );
      const fd = new FormData();
      fd.append('file', new Blob([pngBytes], { type: 'image/png' }), 'selfie.png');
      const upRes = await fetch(`${BASE_URL}/api/media/upload?purpose=kyc`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${googleUser.accessToken}` },
        body: fd,
      });
      const upJson = (await upRes.json()) as any;
      assert.equal(upRes.status, 201, `Upload failed: ${JSON.stringify(upJson)}`);
      assert.ok(upJson.url.includes('/uploads/kyc/'));

      // Verify uploaded image is served safely via /uploads/ with CORP + CORS headers (BE-5)
      const served = await fetch(upJson.url, {
        headers: { Origin: 'http://localhost:3000' },
      });
      assert.equal(served.status, 200);
      assert.equal(served.headers.get('cross-origin-resource-policy'), 'cross-origin');
      assert.equal(served.headers.get('access-control-allow-origin'), 'http://localhost:3000');
      assert.equal(upJson.storageProvider, 'local');

      // Verify invalid non-image bytes rejected (400)
      const badFd = new FormData();
      badFd.append('file', new Blob([Buffer.from('<html>xss</html>')], { type: 'image/png' }), 'evil.png');
      const badUpRes = await fetch(`${BASE_URL}/api/media/upload?purpose=kyc`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${googleUser.accessToken}` },
        body: badFd,
      });
      assert.equal(badUpRes.status, 400);

      // Desktop QR Handoff -> Cold-start Mobile Public Info & Scoped Upload (NO JWT) -> Complete -> Poll Status (BE-1)
      const handoff = await req('POST', '/auth/kyc-handoff', { token: googleUser.accessToken });
      assert.equal(handoff.status, 201);
      assert.ok(handoff.data.handoffToken);
      assert.ok(handoff.data.handoffUrl.includes(`/kyc/handoff/${handoff.data.handoffToken}`));

      // Cold-start mobile reads gesture info WITHOUT JWT
      const pubInfo = await req('GET', `/auth/kyc-handoff/${handoff.data.handoffToken}/public`);
      assert.equal(pubInfo.status, 200);
      assert.equal(pubInfo.data.status, 'pending');
      assert.ok(pubInfo.data.gesture);
      assert.ok(Array.isArray(pubInfo.data.livenessSteps) && pubInfo.data.livenessSteps.length === 2);
      assert.equal(pubInfo.data.accessToken, undefined, 'Public handoff info must never leak JWT');

      // Cold-start mobile uploads selfie WITHOUT JWT using scoped handoff endpoint
      const handoffFd = new FormData();
      handoffFd.append('file', new Blob([pngBytes], { type: 'image/png' }), 'mobile-selfie.png');
      const handoffUpRes = await fetch(
        `${BASE_URL}/api/media/kyc-handoff/${handoff.data.handoffToken}/upload`,
        {
          method: 'POST',
          body: handoffFd,
        },
      );
      const handoffUpJson = (await handoffUpRes.json()) as any;
      assert.equal(handoffUpRes.status, 201, `Handoff upload failed: ${JSON.stringify(handoffUpJson)}`);
      assert.ok(handoffUpJson.url.includes('/uploads/kyc/'));

      const pending = await req('GET', `/auth/kyc-handoff/${handoff.data.handoffToken}`, {
        token: googleUser.accessToken,
      });
      assert.equal(pending.status, 200);
      assert.equal(pending.data.status, 'pending');

      const completed = await req(
        'POST',
        `/auth/kyc-handoff/${handoff.data.handoffToken}/complete`,
        {
          body: {
            gpsConsent: true,
            kycConsent: true,
            kycSelfieUrl: handoffUpJson.url,
            liveness: {
              completedSteps: pubInfo.data.livenessSteps.map((s: any) => s.code),
              capturedViaCamera: true,
              faceDetected: true,
              livenessFramesCount: 8,
              motionScore: 0.36,
            },
          },
        },
      );
      assert.equal(completed.status, 201, `Complete handoff failed: ${JSON.stringify(completed.data)}`);
      assert.equal(completed.data.status, 'completed');
      assert.equal(completed.data.kycVerified, true);
      assert.equal(completed.data.requiresAgeVerification, true);
      assert.equal(completed.data.user.trustScore, 100);

      // Even after mobile KYC selfie completes, Adult18Guard MUST still block protected endpoints until 18+ DOB is verified
      const stillBlocked = await req('GET', '/sessions/live', {
        token: completed.data.accessToken,
      });
      assert.equal(stillBlocked.status, 403);
      assert.equal(stillBlocked.data.code, 'AGE_VERIFICATION_REQUIRED');

      // Reusing completed handoff token for upload must be rejected (400)
      const reuseFd = new FormData();
      reuseFd.append('file', new Blob([pngBytes], { type: 'image/png' }), 'reuse.png');
      const reuseUpRes = await fetch(
        `${BASE_URL}/api/media/kyc-handoff/${handoff.data.handoffToken}/upload`,
        {
          method: 'POST',
          body: reuseFd,
        },
      );
      assert.equal(reuseUpRes.status, 400);

      const polled = await req('GET', `/auth/kyc-handoff/${handoff.data.handoffToken}`, {
        token: googleUser.accessToken,
      });
      assert.equal(polled.status, 200);
      assert.equal(polled.data.status, 'completed');
      assert.equal(polled.data.kycVerified, true);

      // Now Desktop completes 18+ DOB gate without re-sending selfie -> preserves KYC=true and does not double-award trust bonus
      const ageDone = await req('POST', '/auth/verify-age-kyc', {
        token: completed.data.accessToken,
        body: { birthDate: '1996-08-08', gpsConsent: true, kycConsent: true },
      });
      assert.equal(ageDone.status, 201);
      assert.equal(ageDone.data.kycVerified, true);
      assert.equal(ageDone.data.trustScoreBonusApplied, 0);
      assert.equal(ageDone.data.user.isAdultVerified, true);
      assert.equal(ageDone.data.user.trustScore, 100);
      googleUser.accessToken = ageDone.data.accessToken;
      googleUser.refreshToken = ageDone.data.refreshToken;
    });

    await test('PATCH /profile/me rejects > 3 favDrinks (400) & updates valid profile (200)', async () => {
      const bad = await req('PATCH', '/profile/me', {
        token: userA.accessToken,
        body: { favDrinks: ['bia_hoi', 'craft_beer', 'soju', 'cocktail'] },
      });
      assert.equal(bad.status, 400);

      const ok = await req('PATCH', '/profile/me', {
        token: userA.accessToken,
        body: {
          jobTitle: 'Product Designer',
          drinkingCapacity: 'moderate',
          favDrinks: ['craft_beer', 'cocktail'],
          favFoods: ['seafood_snails', 'bbq'],
          styleTags: ['no_pressure', 'tech_startup_talk'],
        },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.data.jobTitle, 'Product Designer');
      assert.deepEqual(ok.data.favDrinks, ['craft_beer', 'cocktail']);
    });

    await test('DELETE /profile/me deletes Google test account permanently & revokes token', async () => {
      const del = await req('DELETE', '/profile/me', { token: googleUser.accessToken });
      assert.equal(del.status, 200);
      assert.equal(del.data.deleted, true);

      const after = await req('GET', '/profile/me', { token: googleUser.accessToken });
      assert.equal(after.status, 403);
    });

    console.log('\n🧪 4. LIVE SESSION (CHẾ ĐỘ LÊN ĐÈN & LOCATION FUZZING)');
    const exactA = { lat: 10.7769, lng: 106.7009 }; // Q.1
    const exactB = { lat: 10.781, lng: 106.695 }; // ~800m away
    const exactC = { lat: 10.794, lng: 106.699 }; // ~1.9km away
    const exactD = { lat: 10.7785, lng: 106.6995 }; // ~230m away

    await test('GET /sessions/live returns isActive=false initially & extend fails (404)', async () => {
      const r = await req('GET', '/sessions/live', { token: userA.accessToken });
      assert.equal(r.status, 200);
      assert.equal(r.data.isActive, false);

      const ext = await req('POST', '/sessions/live/extend', { token: userA.accessToken });
      assert.equal(ext.status, 404);
    });

    await test('POST /sessions/live blocks phone/URL/booking-bar in statusQuote (400)', async () => {
      for (const badQuote of [
        'Gọi mình 0909123456 nhé',
        'Add zalo.me/test nhé',
        'Đi booking bar không',
      ]) {
        const r = await req('POST', '/sessions/live', {
          token: userA.accessToken,
          body: {
            timeSlot: 'now',
            vibeCategory: 'craft_beer',
            billPolicy: 'campuchia',
            statusQuote: badQuote,
            lat: exactA.lat,
            lng: exactA.lng,
          },
        });
        assert.equal(r.status, 400, `Expected 400 for quote: ${badQuote}`);
      }
    });

    await test('POST /sessions/live activates A, B, C, D with 200-400m fuzzed radarLocation', async () => {
      const rA = await req('POST', '/sessions/live', {
        token: userA.accessToken,
        body: {
          timeSlot: 'now',
          vibeCategory: 'craft_beer',
          billPolicy: 'campuchia',
          statusQuote: 'Tan làm Q1 làm 2 ly Craft Beer chill!',
          lat: exactA.lat,
          lng: exactA.lng,
          districtName: 'Quận 1',
          searchRadiusMeters: 5000,
        },
      });
      assert.equal(rA.status, 201);
      assert.equal(rA.data.isActive, true);
      const distFuzz = haversineMeters(
        exactA.lat,
        exactA.lng,
        rA.data.radarLocation.lat,
        rA.data.radarLocation.lng,
      );
      assert.ok(distFuzz >= 195 && distFuzz <= 405, `Fuzz distance ${distFuzz}m out of [200,400]`);

      for (const [tok, coords, vibe, slot, tonightSelfieUrl] of [
        [userB.accessToken, exactB, 'craft_beer', 'now', 'https://cdn.example.com/tonight-b.jpg'],
        [userC.accessToken, exactC, 'seafood_street', 'tonight', undefined],
        [userD.accessToken, exactD, 'cocktail_bar', 'now', undefined],
      ] as const) {
        const res = await req('POST', '/sessions/live', {
          token: tok,
          body: {
            timeSlot: slot,
            vibeCategory: vibe,
            billPolicy: 'campuchia',
            statusQuote: 'Rảnh tối nay tìm bạn nhậu văn minh!',
            lat: coords.lat,
            lng: coords.lng,
            searchRadiusMeters: 5000,
            ...(tonightSelfieUrl ? { tonightSelfieUrl } : {}),
          },
        });
        assert.equal(res.status, 201);
        if (tonightSelfieUrl) {
          assert.equal(res.data.isVerifiedTonight, true);
          assert.equal(res.data.liveBadgeLabel, 'Vừa xác thực tối nay ✓');
        } else {
          assert.equal(res.data.isVerifiedTonight, false);
        }
      }
    });

    await test('POST /sessions/live/extend extends TTL by +2h & DELETE /sessions/live deactivates', async () => {
      const before = await req('GET', '/sessions/live', { token: userD.accessToken });
      const ext = await req('POST', '/sessions/live/extend', { token: userD.accessToken });
      assert.equal(ext.status, 201);
      const diffHours =
        (new Date(ext.data.expiresAt).getTime() -
          new Date(before.data.session.expiresAt).getTime()) /
        3_600_000;
      assert.ok(Math.abs(diffHours - 2) < 0.01, `Expected +2h extension, got ${diffHours}`);

      const off = await req('DELETE', '/sessions/live', { token: userD.accessToken });
      assert.equal(off.status, 200);
      assert.equal(off.data.isActive, false);

      // Re-enable userD for later tests
      await req('POST', '/sessions/live', {
        token: userD.accessToken,
        body: {
          timeSlot: 'now',
          vibeCategory: 'cocktail_bar',
          billPolicy: 'campuchia',
          statusQuote: 'Cocktail chill Q1',
          lat: exactD.lat,
          lng: exactD.lng,
        },
      });
    });

    console.log('\n🧪 5. VENUES (POSTGIS NEARBY & MIDPOINT + BLACKLIST FILTER)');
    await test('GET /venues/nearby validates query params (400 on invalid lat)', async () => {
      const bad = await req('GET', '/venues/nearby?lat=abc&lng=106.7', {
        token: userA.accessToken,
      });
      assert.equal(bad.status, 400);
    });

    await test('GET /venues/midpoint near Bùi Viện NEVER returns blacklisted venue', async () => {
      // Midpoint right at Bùi Viện (10.7674, 106.6939)
      const r = await req(
        'GET',
        '/venues/midpoint?latA=10.7674&lngA=106.6939&latB=10.7674&lngB=106.6939',
        { token: userA.accessToken },
      );
      assert.equal(r.status, 200);
      assert.ok(r.data.venues.length > 0 && r.data.venues.length <= 3);
      assert.ok(
        !r.data.venues.some((v: any) => v.name.includes('BLACKLISTED')),
        'Blacklisted venue leaked into midpoint recommendations!',
      );
    });

    console.log('\n🧪 6. GROUP TABLES (TẠO BÀN, XIN GHÉP & CHỐNG RACE CONDITION GHẾ CUỐI)');
    await test('GET /tables validates query params (400 on missing lat/lng)', async () => {
      const bad = await req('GET', '/tables', { token: userA.accessToken });
      assert.equal(bad.status, 400);
    });

    await test('POST /tables creates a 1-slot table & enforces Free quota (2nd table -> 429)', async () => {
      const r = await req('POST', '/tables', {
        token: userC.accessToken,
        body: {
          title: '2 anh em ngồi Ốc Khánh tuyển thêm 1 bạn cho vui',
          venueNameCustom: 'Ốc Khánh — Nguyễn Bỉnh Khiêm',
          venueAddress: '25/5 Nguyễn Bỉnh Khiêm, Q.1',
          tableNumber: 'Bàn 12',
          vibeCategory: 'seafood_street',
          billPolicy: 'campuchia',
          lat: exactC.lat,
          lng: exactC.lng,
          currentMembers: 2,
          maxSlots: 3,
          estimatedBillVnd: 180000,
        },
      });
      assert.equal(r.status, 201);
      tableId = r.data.id;

      const second = await req('POST', '/tables', {
        token: userC.accessToken,
        body: {
          title: 'Bàn thứ hai trong ngày sẽ bị giới hạn Free',
          venueNameCustom: 'Ốc Đào',
          lat: exactC.lat,
          lng: exactC.lng,
          maxSlots: 2,
        },
      });
      assert.equal(second.status, 429);
    });

    await test('Malformed UUID on /tables/:id/requests returns 400 INVALID_UUID_PARAM (not 500)', async () => {
      const r = await req('POST', '/tables/not-a-uuid/requests', {
        token: userA.accessToken,
        body: { note: 'Cho mình ghép nhé' },
      });
      assert.equal(r.status, 400);
      assert.equal(r.data.code, 'INVALID_UUID_PARAM');
    });

    await test('Concurrency Race Condition Test: 2 simultaneous approvals on 1-slot table -> exactly 1 wins', async () => {
      // Host cannot join own table
      const hostSelf = await req('POST', `/tables/${tableId}/requests`, {
        token: userC.accessToken,
        body: { note: 'Self join' },
      });
      assert.equal(hostSelf.status, 400);

      // B & D both request to join
      const reqB = await req('POST', `/tables/${tableId}/requests`, {
        token: userB.accessToken,
        body: { note: 'Mình ở gần qua liền!' },
      });
      assert.equal(reqB.status, 201);

      // Duplicate request -> 409
      const dupB = await req('POST', `/tables/${tableId}/requests`, {
        token: userB.accessToken,
        body: { note: 'Xin lại' },
      });
      assert.equal(dupB.status, 409);

      const reqD = await req('POST', `/tables/${tableId}/requests`, {
        token: userD.accessToken,
        body: { note: 'Cho mình nhập hội với!' },
      });
      assert.equal(reqD.status, 201);

      // Non-host cannot view requests -> 403
      const nonHostList = await req('GET', `/tables/${tableId}/requests`, {
        token: userB.accessToken,
      });
      assert.equal(nonHostList.status, 403);

      // Host lists requests -> verify FE requester nested shape & flat fields
      const hostList = await req('GET', `/tables/${tableId}/requests`, {
        token: userC.accessToken,
      });
      assert.equal(hostList.status, 200);
      assert.ok(hostList.data.length >= 2);
      assert.ok(hostList.data[0].requester?.displayName);

      // Host fires BOTH approvals concurrently!
      const [app1, app2] = await Promise.all([
        req('PATCH', `/tables/${tableId}/requests/${reqB.data.id}`, {
          token: userC.accessToken,
          body: { status: 'approved' },
        }),
        req('PATCH', `/tables/${tableId}/requests/${reqD.data.id}`, {
          token: userC.accessToken,
          body: { status: 'approved' },
        }),
      ]);

      const statuses = [app1.status, app2.status].sort();
      assert.deepEqual(statuses, [200, 409], `Expected [200, 409], got ${statuses}`);

      const dbCheck = await pool.query(
        `SELECT filled_slots, max_slots, status FROM group_tables WHERE id = $1`,
        [tableId],
      );
      assert.equal(dbCheck.rows[0].filled_slots, 1);
      assert.equal(dbCheck.rows[0].status, 'closed');
    });

    console.log('\n🧪 7. DISCOVERY FEED, SWIPE, REWIND & MATCH ENGINE');
    await test('GET /discovery/feed ranks candidates, shows Radar pins (amber+teal), never leaks exact GPS', async () => {
      // Create another open table so radarPins also has teal group_table
      await req('POST', '/tables', {
        token: userA.accessToken,
        body: {
          title: 'Bàn Craft Beer Pasteur tuyển 2 bạn',
          venueNameCustom: 'Pasteur Street Brewing Co.',
          vibeCategory: 'craft_beer',
          lat: exactA.lat,
          lng: exactA.lng,
          currentMembers: 1,
          maxSlots: 3,
        },
      });

      const feed = await req('GET', '/discovery/feed?radius=5000&vibe=all&kycOnly=true', {
        token: userA.accessToken,
      });
      assert.equal(feed.status, 200);
      assert.ok(feed.data.cards.length >= 3, 'Expected B, C, and D in KYC-only feed under Hard Gate');
      assert.ok(Array.isArray(feed.data.candidates) && feed.data.candidates.length === feed.data.cards.length);
      assert.ok(Array.isArray(feed.data.nearbyGroupTables) && feed.data.nearbyGroupTables.length >= 1);
      assert.ok(feed.data.myRadarCenter?.lat && feed.data.myRadarCenter?.lng);
      assert.ok(feed.data.cards.every((c: any) => c.isKycVerified === true), 'All kycOnly cards must be verified');
      assert.ok(!feed.data.cards.some((c: any) => c.userId === userA.userId), 'Self must be excluded');

      // Ensure User B's exact coordinates are NOT returned
      const cardB = feed.data.cards.find((c: any) => c.userId === userB.userId);
      assert.ok(cardB, 'User B must be in feed');
      assert.equal(cardB.isVerifiedTonight, true, 'User B opted into tonight check-in badge');
      assert.equal(cardB.liveBadgeLabel, 'Vừa xác thực tối nay ✓');
      assert.ok(cardB.radarLocation?.lat === cardB.radarLat && typeof cardB.distanceMeters === 'number');
      const leakCheck = haversineMeters(exactB.lat, exactB.lng, cardB.radarLat, cardB.radarLng);
      assert.ok(leakCheck >= 195 && leakCheck <= 405, `Card B fuzzed offset=${leakCheck}m`);

      // Check Radar pins include both individual & group_table
      assert.ok(feed.data.radarPins.some((p: any) => p.pinType === 'individual'));
      assert.ok(feed.data.radarPins.some((p: any) => p.pinType === 'group_table'));
    });

    await test('POST /swipes PASS + POST /swipes/rewind restores card; 2nd rewind -> 404', async () => {
      const passRes = await req('POST', '/swipes', {
        token: userA.accessToken,
        body: { targetId: userB.userId, action: 'pass' },
      });
      assert.equal(passRes.status, 201);
      assert.equal(passRes.data.isMatch, false);

      // Verify B hidden from feed
      const feedAfterPass = await req('GET', '/discovery/feed?radius=5000', {
        token: userA.accessToken,
      });
      assert.ok(!feedAfterPass.data.cards.some((c: any) => c.userId === userB.userId));

      // Rewind!
      const rewind = await req('POST', '/swipes/rewind', { token: userA.accessToken });
      assert.equal(rewind.status, 201);
      assert.equal(rewind.data.rewound, true);
      assert.equal(rewind.data.target.userId, userB.userId);

      // 2nd rewind -> 404
      const rewind2 = await req('POST', '/swipes/rewind', { token: userA.accessToken });
      assert.equal(rewind2.status, 404);
    });

    await test('POST /swipes SUPER_INVITE quota & priority boost + Mutual LIKE creates MATCH + Midpoint Venues', async () => {
      // Self-swipe -> 400
      const selfSwipe = await req('POST', '/swipes', {
        token: userA.accessToken,
        body: { targetId: userA.userId, action: 'like' },
      });
      assert.equal(selfSwipe.status, 400);

      // User B sends SUPER_INVITE to User A (with forbidden link -> 400 first)
      const badSuper = await req('POST', '/swipes', {
        token: userB.accessToken,
        body: {
          targetId: userA.userId,
          action: 'super_invite',
          inviteNote: 'Vào https://evil.com nhé',
        },
      });
      assert.equal(badSuper.status, 400);

      // Valid super invite B -> A
      const superOk = await req('POST', '/swipes', {
        token: userB.accessToken,
        body: {
          targetId: userA.userId,
          action: 'super_invite',
          inviteNote: 'Qua Pasteur làm 2 ly Craft Beer nha!',
        },
      });
      assert.equal(superOk.status, 201);
      assert.equal(superOk.data.isMatch, false);

      // 2nd super invite same day for Free user B -> 429
      const superLimit = await req('POST', '/swipes', {
        token: userB.accessToken,
        body: { targetId: userD.userId, action: 'super_invite', inviteNote: 'Mời ly!' },
      });
      assert.equal(superLimit.status, 429);

      // Check User A's feed pins User B at top with isSuperInvite=true
      const feedA = await req('GET', '/discovery/feed?radius=5000', {
        token: userA.accessToken,
      });
      assert.equal(feedA.data.cards[0].userId, userB.userId);
      assert.equal(feedA.data.cards[0].isSuperInvite, true);

      // Check incoming invites endpoint shows userB's super invite to userA
      const incomingA = await req('GET', '/swipes/incoming', { token: userA.accessToken });
      assert.equal(incomingA.status, 200);
      assert.ok(
        incomingA.data.invites.some(
          (i: any) => i.userId === userB.userId && i.action === 'super_invite',
        ),
        'Expected super_invite from B in /swipes/incoming',
      );

      // User A LIKEs User B -> MATCH CREATED!
      const matchRes = await req('POST', '/swipes', {
        token: userA.accessToken,
        body: { targetId: userB.userId, action: 'like' },
      });
      assert.equal(matchRes.status, 201);
      assert.equal(matchRes.data.isMatch, true);
      assert.ok(matchRes.data.matchId);
      assert.ok(matchRes.data.midpointVenues.length > 0 && matchRes.data.midpointVenues.length <= 3);
      matchId = matchRes.data.matchId;
      selectedVenueId = matchRes.data.midpointVenues[0].id;
    });

    console.log('\n🧪 8. MEETUP CONFIRMATION, REALTIME WEBSOCKET CHAT & VIETQR');
    await test('GET /matches + PATCH /matches/:id/confirm-venue (Blacklisted rejected, 2-sided confirm -> confirmed)', async () => {
      const list = await req('GET', '/matches', { token: userA.accessToken });
      assert.equal(list.status, 200);
      assert.ok(list.data.some((m: any) => m.id === matchId));

      // Blacklisted venue rejected
      const blk = await pool.query(
        `SELECT id FROM venues WHERE is_blacklisted = TRUE LIMIT 1`,
      );
      const badConfirm = await req('PATCH', `/matches/${matchId}/confirm-venue`, {
        token: userA.accessToken,
        body: {
          venueId: blk.rows[0].id,
          scheduledTime: new Date(Date.now() + 3600_000).toISOString(),
        },
      });
      assert.equal(badConfirm.status, 400);

      // Non-member D cannot confirm -> 403
      const forbidConfirm = await req('PATCH', `/matches/${matchId}/confirm-venue`, {
        token: userD.accessToken,
        body: {
          venueId: selectedVenueId,
          scheduledTime: new Date(Date.now() + 3600_000).toISOString(),
        },
      });
      assert.equal(forbidConfirm.status, 403);

      const sched = new Date(Date.now() + 3600_000).toISOString();
      const cA = await req('PATCH', `/matches/${matchId}/confirm-venue`, {
        token: userA.accessToken,
        body: { venueId: selectedVenueId, scheduledTime: sched },
      });
      assert.equal(cA.status, 200);
      assert.equal(cA.data.meetupStatus, 'proposed');
      assert.equal(cA.data.bothConfirmed, false);

      const cB = await req('PATCH', `/matches/${matchId}/confirm-venue`, {
        token: userB.accessToken,
        body: { venueId: selectedVenueId, scheduledTime: sched },
      });
      assert.equal(cB.status, 200);
      assert.equal(cB.data.meetupStatus, 'confirmed');
      assert.equal(cB.data.bothConfirmed, true);
    });

    await test('Socket.io /realtime Chat + REST messages + image blur + VietQR Bill Split', async () => {
      // Connect invalid token -> disconnected
      await new Promise<void>((resolve) => {
        const badSock = io(`${BASE_URL}/realtime`, {
          auth: { token: 'invalid.jwt.token' },
          transports: ['websocket'],
          reconnection: false,
        });
        badSock.on('disconnect', () => {
          badSock.close();
          resolve();
        });
        badSock.on('connect_error', () => {
          badSock.close();
          resolve();
        });
      });

      // Connect A & B
      socketA = io(`${BASE_URL}/realtime`, {
        auth: { token: userA.accessToken },
        transports: ['websocket'],
        reconnection: false,
      });
      socketB = io(`${BASE_URL}/realtime`, {
        auth: { token: userB.accessToken },
        transports: ['websocket'],
        reconnection: false,
      });

      await Promise.all([
        new Promise<void>((res, rej) => {
          socketA!.on('connect', () => res());
          socketA!.on('connect_error', rej);
        }),
        new Promise<void>((res, rej) => {
          socketB!.on('connect', () => res());
          socketB!.on('connect_error', rej);
        }),
      ]);

      const joinA = await socketA.emitWithAck('room:join', { roomId: matchId, roomType: 'match' });
      const joinB = await socketB.emitWithAck('room:join', { roomId: matchId, roomType: 'match' });
      assert.equal(joinA.ok, true);
      assert.equal(joinB.ok, true);

      const receivedPromise = new Promise<any>((resolve) => {
        socketB!.once('chat:message', (msg) => resolve(msg));
      });

      const sendAck = await socketA.emitWithAck('chat:send', {
        roomId: matchId,
        roomType: 'match',
        content: 'Mình sắp tới trong 10p nha!',
      });
      assert.equal(sendAck.ok, true);

      const pushed = await receivedPromise;
      assert.equal(pushed.content, 'Mình sắp tới trong 10p nha!');

      // REST image message -> blurredByDefault: true
      const imgMsg = await req('POST', `/conversations/${matchId}/messages`, {
        token: userA.accessToken,
        body: {
          roomType: 'match',
          msgType: 'image',
          content: 'https://cdn.example.com/beer.jpg',
        },
      });
      assert.equal(imgMsg.status, 201);
      assert.equal(imgMsg.data.metadata.blurredByDefault, true);

      // Non-member D blocked from reading chat -> 403
      const forbidRead = await req('GET', `/conversations/${matchId}/messages?roomType=match`, {
        token: userD.accessToken,
      });
      assert.equal(forbidRead.status, 403);

      // VietQR Bill Split (both billSplit.* and top-level FE fields)
      const split = await req('POST', `/conversations/${matchId}/bill-split`, {
        token: userA.accessToken,
        body: {
          roomType: 'match',
          totalAmountVnd: 500000,
          participantCount: 3,
          bankId: 'vcb',
          accountNumber: '0071001234567',
          accountName: 'Nguyen Minh Khoa',
          description: 'Chia bill Yemata',
        },
      });
      assert.equal(split.status, 201);
      assert.equal(split.data.billSplit.perPersonVnd, 167000);
      assert.equal(split.data.perPersonVnd, 167000);
      assert.ok(split.data.vietQrUrl?.startsWith('https://img.vietqr.io/image/VCB-'));
      assert.ok(
        split.data.billSplit.vietQrUrl.startsWith(
          'https://img.vietqr.io/image/VCB-0071001234567-compact2.png',
        ),
      );

      // Unread summary BEFORE userB reads messages
      const unreadBefore = await req('GET', '/conversations/unread-summary', {
        token: userB.accessToken,
      });
      assert.equal(unreadBefore.status, 200);
      assert.ok(unreadBefore.data.totalUnread >= 1);

      // History contains all messages + quickReplies (auto-marks read)
      const history = await req('GET', `/conversations/${matchId}/messages?roomType=match`, {
        token: userB.accessToken,
      });
      assert.equal(history.status, 200);
      assert.ok(history.data.quickReplies.length >= 3);
      assert.ok(history.data.messages.length >= 4);

      const markRead = await req('POST', `/conversations/${matchId}/read?roomType=match`, {
        token: userB.accessToken,
      });
      assert.equal(markRead.status, 201);

      const unreadAfter = await req('GET', '/conversations/unread-summary', {
        token: userB.accessToken,
      });
      assert.equal(unreadAfter.status, 200);
      const matchRoomAfter = unreadAfter.data.rooms.find((r: any) => r.roomId === matchId);
      assert.equal(matchRoomAfter?.unreadCount, 0);
      for (const room of unreadAfter.data.rooms) {
        if (room.unreadCount > 0) {
          await req('POST', `/conversations/${room.roomId}/read?roomType=${room.roomType}`, {
            token: userB.accessToken,
          });
        }
      }
      const unreadCleared = await req('GET', '/conversations/unread-summary', {
        token: userB.accessToken,
      });
      assert.equal(unreadCleared.data.totalUnread, 0);
    });

    console.log('\n🧪 9. SAFETY SHARE TRIP, RIDE LINKS, DOUBLE-BLIND REVIEW & AUTO-BAN');
    await test('POST/GET /safety/share-link (Public 12h link + checkInNow) & GET /safety/ride-links', async () => {
      const share = await req('POST', '/safety/share-link', {
        token: userB.accessToken,
        body: { matchId, checkInNow: true },
      });
      assert.equal(share.status, 201);
      assert.ok(share.data.shareToken);
      assert.ok(
        share.data.shareUrl.includes(`/s/${share.data.shareToken}`),
        `Expected /s/${share.data.shareToken} in shareUrl, got ${share.data.shareUrl}`,
      );
      assert.ok(share.data.rideHailingLinks.grab.startsWith('grab://'));
      shareToken = share.data.shareToken;

      // Public read (NO JWT) — verify BE-6 root compatibility fields + nested companion
      const pub = await req('GET', `/safety/share-link/${shareToken}`);
      assert.equal(pub.status, 200);
      assert.equal(pub.data.companion.partnerName, 'Minh Khoa Test');
      assert.equal(pub.data.companionName, 'Minh Khoa Test');
      assert.equal(pub.data.companionKycVerified, true);
      assert.equal(pub.data.checkedIn, true);
      assert.equal(pub.data.status, 'checked_in');
      assert.ok(pub.data.checkedInAt);
      assert.equal(pub.data.checkInAt, pub.data.checkedInAt);

      const notFound = await req('GET', '/safety/share-link/nonexistent-token-xyz');
      assert.equal(notFound.status, 404);

      const rides = await req('GET', '/safety/ride-links?lat=10.77&lng=106.7&name=Home', {
        token: userB.accessToken,
      });
      assert.equal(rides.status, 200);
      assert.ok(rides.data.xanhSm.startsWith('xanhsm://'));
      assert.ok(rides.data.xanhsm.startsWith('xanhsm://'));
      assert.ok(rides.data.be.startsWith('beapp://'));
    });

    await test('POST /matches/:id/review awards badges & Trust Score, rejects duplicate (409)', async () => {
      const rev = await req('POST', `/matches/${matchId}/review`, {
        token: userA.accessToken,
        body: {
          didMeet: true,
          positiveBadges: ['punctual', 'no_pressure'],
        },
      });
      assert.equal(rev.status, 201);
      assert.equal(rev.data.reviewed, true);
      assert.equal(rev.data.trustUpdate.trustScore, 100);

      const dup = await req('POST', `/matches/${matchId}/review`, {
        token: userA.accessToken,
        body: { didMeet: true, positiveBadges: ['fun_vibe'] },
      });
      assert.equal(dup.status, 409);

      // Verify user B earned badges persisted
      const profB = await req('GET', '/profile/me', { token: userB.accessToken });
      assert.equal(profB.data.earnedBadges.punctual, 1);
      assert.equal(profB.data.earnedBadges.no_pressure, 1);

      // Verify Vietnamese review tag normalization from FE (["Đúng giờ", "Vui vẻ", "Sòng phẳng"])
      const revB = await req('POST', `/matches/${matchId}/review`, {
        token: userB.accessToken,
        body: {
          didMeet: true,
          positiveBadges: ['Đúng giờ', 'Vui vẻ', 'Sòng phẳng'],
        },
      });
      assert.equal(revB.status, 201);
      const profA = await req('GET', '/profile/me', { token: userA.accessToken });
      assert.equal(profA.data.earnedBadges.punctual, 1);
      assert.equal(profA.data.earnedBadges.fun_vibe, 1);
    });

    await test('POST /safety/reports: 2 independent severe reports permanently ban user & revoke JWT immediately', async () => {
      // Report #1 against userC (by userB)
      const r1 = await req('POST', '/safety/reports', {
        token: userB.accessToken,
        body: {
          reportedUserId: userC.userId,
          reason: 'forced_drinking',
          details: 'Ép uống liên tục',
          blockUser: true,
        },
      });
      assert.equal(r1.status, 201);
      assert.equal(r1.data.permanentlyBanned, false);

      // Report #2 against userC (by userD) -> permanent ban!
      const r2 = await req('POST', '/safety/reports', {
        token: userD.accessToken,
        body: {
          reportedUserId: userC.userId,
          reason: 'harassment',
          details: 'Quấy rối tại bàn',
          blockUser: true,
        },
      });
      assert.equal(r2.status, 201);
      assert.equal(r2.data.permanentlyBanned, true);

      // Instant revocation: userC's existing access token MUST immediately return 403!
      const bannedCall = await req('GET', '/profile/me', { token: userC.accessToken });
      assert.equal(bannedCall.status, 403);
    });
  } finally {
    if (socketA) socketA.close();
    if (socketB) socketB.close();

    // Clean up all synthetic test data from Supabase & Memurai
    if (createdUserIds.length > 0) {
      await pool.query(`DELETE FROM users WHERE id = ANY($1::uuid[])`, [createdUserIds]);
    }
    for (const ph of createdTestPhones) {
      await redis.del(`zomate:auth:underage:${ph}`, `zomate:auth:otp:${ph}`);
    }
    for (const uid of createdUserIds) {
      await redis.zrem('zomate:live:geo', uid);
      await redis.del(
        `zomate:live:meta:${uid}`,
        `zomate:swipes:seen:${uid}`,
        `zomate:swipes:liked:${uid}`,
        `zomate:swipes:super:${uid}`,
        `zomate:swipes:last_pass:${uid}`,
        `zomate:auth:banned:${uid}`,
      );
    }

    await pool.end();
    await redis.quit();
  }

  console.log(`\n📊 KẾT QUẢ E2E SUITE: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.error('\n❌ Failures detail:', failures);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal E2E error:', err);
  process.exit(1);
});

