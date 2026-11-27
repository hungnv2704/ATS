/**
 * TalentVision ATS — End-to-End Verification Script (Node 24 built-in fetch/FormData/Blob)
 * Verifies Career Site (3000), Dashboard (5173), and API (4000) against live running servers.
 */

const API_BASE = 'http://localhost:4000';
const CAREER_BASE = 'http://localhost:3000';
const DASHBOARD_BASE = 'http://localhost:5173';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function apiJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, headers: res.headers, data };
}

async function login(email, password = 'Password123!') {
  const { status, data } = await apiJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert(status === 200 && data?.token, `Login failed for ${email}: status=${status}`);
  return data;
}

async function run() {
  console.log('\n=== TalentVision ATS E2E Verification ===\n');

  // 1. Career Site & Dashboard HTTP 200 checks
  console.log('1. Frontend Pages (Career Site & Dashboard)');
  const careerPaths = [
    '/',
    '/jobs/backend-developer',
    '/track',
    '/offer/offer-demo-token-001',
    '/preboarding/preboard-demo-token-001',
    '/unsubscribe',
  ];
  for (const p of careerPaths) {
    await test(`Career Site GET ${p} -> 200`, async () => {
      const res = await fetch(`${CAREER_BASE}${p}`);
      assert(res.status === 200, `Expected 200, got ${res.status}`);
    });
  }

  await test('Dashboard GET / -> 200', async () => {
    const res = await fetch(`${DASHBOARD_BASE}/`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await test('API GET /api/health -> 200', async () => {
    const { status, data } = await apiJson('/api/health');
    assert(status === 200 && data?.status === 'ok', `Expected 200 status:'ok', got ${status}`);
  });

  // 2. Auth & RBAC
  console.log('\n2. Auth & RBAC (BR-01)');
  let adminAuth;
  let recruiterAuth;
  let hmAuth;

  await test('Login as admin, recruiter, hm.tech', async () => {
    adminAuth = await login('admin@talentvision.vn');
    recruiterAuth = await login('recruiter@talentvision.vn');
    hmAuth = await login('hm.tech@talentvision.vn');
    assert(adminAuth.user.role === 'ADMIN', 'Expected ADMIN role');
    assert(recruiterAuth.user.role === 'RECRUITER', 'Expected RECRUITER role');
    assert(hmAuth.user.role === 'HIRING_MANAGER', 'Expected HIRING_MANAGER role');
  });

  await test('HM gets 403 on POST /api/users (Admin-only)', async () => {
    const { status } = await apiJson('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${hmAuth.token}`,
      },
      body: JSON.stringify({
        email: 'unauth@talentvision.vn',
        name: 'Unauth User',
        role: 'RECRUITER',
      }),
    });
    assert(status === 403, `Expected 403, got ${status}`);
  });

  await test('HM gets 403 on cross-department /api/reports/summary?departmentId=dept-biz (BR-01)', async () => {
    const { status } = await apiJson('/api/reports/summary?departmentId=dept-biz', {
      headers: { Authorization: `Bearer ${hmAuth.token}` },
    });
    assert(status === 403, `Expected 403, got ${status}`);
  });

  // 3. Requisition 2-level approval
  console.log('\n3. Requisition 2-Level Approval (BR-01 / AC-19)');
  await test('POST /api/requisitions -> submit -> L1 approve -> L2 approve -> auto-creates Job', async () => {
    const createRes = await apiJson('/api/requisitions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${hmAuth.token}`,
      },
      body: JSON.stringify({
        title: 'Senior DevOps Engineer E2E',
        departmentId: 'dept-tech',
        minSalary: 35000000,
        maxSalary: 55000000,
        headcount: 1,
        reason: 'EXPANSION',
        submit: false,
      }),
    });
    assert(createRes.status === 201 && createRes.data?.id, `Create req failed: ${createRes.status}`);
    const reqId = createRes.data.id;

    const submitRes = await apiJson(`/api/requisitions/${reqId}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${hmAuth.token}` },
    });
    assert(submitRes.status === 200 && submitRes.data?.status === 'PENDING_L1', `Submit failed: ${submitRes.status}`);

    const l1Res = await apiJson(`/api/requisitions/${reqId}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({ action: 'APPROVE', comment: 'L1 OK' }),
    });
    assert(l1Res.status === 200 && l1Res.data?.status === 'PENDING_L2', `L1 failed: ${l1Res.status} ${l1Res.data?.status}`);

    const l2Res = await apiJson(`/api/requisitions/${reqId}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminAuth.token}`,
      },
      body: JSON.stringify({ action: 'APPROVE', comment: 'L2 OK' }),
    });
    assert(l2Res.status === 200 && l2Res.data?.status === 'APPROVED', `L2 failed: ${l2Res.status}`);
    assert(Array.isArray(l2Res.data?.jobs) && l2Res.data.jobs.length > 0, 'Expected auto-created Job on L2 approval');
    assert(l2Res.data.jobs[0].status === 'APPROVED', `Expected Job status APPROVED, got ${l2Res.data.jobs[0].status}`);
  });

  // 4. Public CV Apply, Track, Anti-duplication
  console.log('\n4. Public CV Apply, Track & Anti-duplication (BR-02 / BR-05)');
  const testEmail = `e2e.candidate.${Date.now()}@example.com`;
  let createdAppId = null;
  let createdCandidateId = null;
  let createdTrackingCode = null;

  await test('OTP request -> verify -> multipart CV apply -> returns APP-... trackingCode', async () => {
    const otpReq = await apiJson('/api/public/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, purpose: 'APPLY' }),
    });
    assert(otpReq.status === 200 && otpReq.data?.sent === true, `OTP request failed: ${otpReq.status}`);

    const otpVerify = await apiJson('/api/public/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, otp: '123456', purpose: 'APPLY' }),
    });
    assert(otpVerify.status === 200 && otpVerify.data?.verified === true, `OTP verify failed: ${otpVerify.status}`);

    const form = new FormData();
    form.append('fullName', 'Nguyễn Văn E2E');
    form.append('email', testEmail);
    form.append('phone', '0901234567');
    form.append('jobSlug', 'backend-developer');
    form.append('consentAgreed', 'true');
    form.append('marketingConsent', 'true');
    const pdfBlob = new Blob(['%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'], {
      type: 'application/pdf',
    });
    form.append('cv', pdfBlob, 'nguyen-van-e2e.pdf');

    const applyRes = await apiJson('/api/public/applications', {
      method: 'POST',
      body: form,
    });
    assert(applyRes.status === 201 || applyRes.status === 200, `Apply failed: ${applyRes.status} ${JSON.stringify(applyRes.data)}`);
    createdTrackingCode = applyRes.data?.trackingCode;
    assert(typeof createdTrackingCode === 'string' && createdTrackingCode.startsWith('APP-'), `Invalid trackingCode: ${createdTrackingCode}`);

    const appsRes = await apiJson(`/api/applications?search=${encodeURIComponent(createdTrackingCode)}`, {
      headers: { Authorization: `Bearer ${recruiterAuth.token}` },
    });
    const appList = Array.isArray(appsRes.data) ? appsRes.data : appsRes.data?.items ?? [];
    const foundApp = appList.find((a) => a.trackingCode === createdTrackingCode);
    assert(foundApp?.id, `Could not find created application by trackingCode ${createdTrackingCode}`);
    createdAppId = foundApp.id;
    createdCandidateId = foundApp.candidateId ?? foundApp.candidate?.id;
  });

  await test('GET /api/public/track returns newly submitted application', async () => {
    const trackRes = await apiJson(
      `/api/public/track?code=${encodeURIComponent(createdTrackingCode)}&email=${encodeURIComponent(testEmail)}`,
    );
    assert(trackRes.status === 200 && trackRes.data?.trackingCode === createdTrackingCode, `Track failed: ${trackRes.status}`);
  });

  await test('Duplicate application with same email & job returns 409 (BR-05)', async () => {
    const form = new FormData();
    form.append('fullName', 'Nguyễn Văn E2E');
    form.append('email', testEmail);
    form.append('phone', '0901234567');
    form.append('jobSlug', 'backend-developer');
    form.append('consentAgreed', 'true');
    const pdfBlob = new Blob(['%PDF-1.4\n%%EOF'], { type: 'application/pdf' });
    form.append('cv', pdfBlob, 'dup.pdf');

    const dupRes = await apiJson('/api/public/applications', {
      method: 'POST',
      body: form,
    });
    assert(dupRes.status === 409, `Expected 409 for duplicate email, got ${dupRes.status}`);
  });

  // 5. Kanban Stage Transitions
  console.log('\n5. Kanban Stage Transitions (BR-03 / BR-09)');
  await test('NEW -> OFFER fails with 4xx (BR-03)', async () => {
    const res = await apiJson(`/api/applications/${createdAppId}/stage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({ toStage: 'OFFER' }),
    });
    assert(res.status >= 400 && res.status < 500, `Expected 4xx, got ${res.status}`);
  });

  await test('NEW -> SCREENING succeeds', async () => {
    const res = await apiJson(`/api/applications/${createdAppId}/stage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({ toStage: 'SCREENING' }),
    });
    assert(res.status === 200 && res.data?.stage === 'SCREENING', `Expected SCREENING, got ${res.status} ${res.data?.stage}`);
    createdCandidateId = res.data?.candidateId ?? res.data?.candidate?.id;
  });

  await test('SCREENING -> REJECTED without rejectionReasonId fails with 4xx (BR-09)', async () => {
    const res = await apiJson(`/api/applications/${createdAppId}/stage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({ toStage: 'REJECTED' }),
    });
    assert(res.status >= 400 && res.status < 500, `Expected 4xx, got ${res.status}`);
  });

  // 6. Interview Conflict & Scorecard Lock
  console.log('\n6. Interview Conflict & Scorecard Lock (AC-26 / AC-28)');
  let createdInterviewId = null;
  await test('Overlapping interview returns 409 CONFLICT (AC-26)', async () => {
    const usersRes = await apiJson('/api/users', {
      headers: { Authorization: `Bearer ${recruiterAuth.token}` },
    });
    const users = Array.isArray(usersRes.data) ? usersRes.data : usersRes.data?.items ?? [];
    const interviewer = users.find((u) => u.email === 'interviewer@talentvision.vn') ?? users[0];
    assert(interviewer?.id, 'No interviewer found');

    const slotTime = new Date(Date.now() + 72 * 3_600_000).toISOString();
    const first = await apiJson('/api/interviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({
        applicationId: createdAppId,
        roundName: 'Phỏng vấn Kỹ thuật V1',
        roundStage: 'INTERVIEW_1',
        format: 'ONLINE',
        scheduledAt: slotTime,
        durationMinutes: 60,
        interviewerIds: [interviewer.id],
      }),
    });
    assert(first.status === 201 || first.status === 200, `First interview failed: ${first.status}`);
    createdInterviewId = first.data?.id;

    const overlap = await apiJson('/api/interviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({
        applicationId: createdAppId,
        roundName: 'Phỏng vấn Trùng Lịch',
        roundStage: 'INTERVIEW_1',
        format: 'ONLINE',
        scheduledAt: slotTime,
        durationMinutes: 60,
        interviewerIds: [interviewer.id],
      }),
    });
    assert(overlap.status === 409 && overlap.data?.code === 'CONFLICT', `Expected 409 CONFLICT, got ${overlap.status}`);
  });

  await test('Scorecard submission locks evaluation and blocks re-submit with 409 (AC-28)', async () => {
    const interviewerAuth = await login('interviewer@talentvision.vn');
    const submitEval = await apiJson(`/api/interviews/${createdInterviewId}/evaluations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${interviewerAuth.token}`,
      },
      body: JSON.stringify({
        scores: { technical: 4, problemSolving: 5, communication: 4, cultureFit: 4 },
        strengths: 'Nắm chắc Node.js và TypeScript',
        weaknesses: 'Cần thêm kinh nghiệm Kubernetes',
        recommendation: 'RECOMMEND_HIRE',
      }),
    });
    assert(submitEval.status === 200 || submitEval.status === 201, `Submit scorecard failed: ${submitEval.status}`);
    assert(submitEval.data?.isLocked === true, 'Expected scorecard isLocked=true');

    const resubmit = await apiJson(`/api/interviews/${createdInterviewId}/evaluations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${interviewerAuth.token}`,
      },
      body: JSON.stringify({
        scores: { technical: 5 },
        recommendation: 'RECOMMEND_HIRE',
      }),
    });
    assert(resubmit.status === 409 && resubmit.data?.code === 'SCORECARD_LOCKED', `Expected 409 SCORECARD_LOCKED, got ${resubmit.status}`);
  });

  // 7. Offer Budget Check
  console.log('\n7. Offer Budget Check (AC-35)');
  await test('POST /api/offers above Requisition.maxSalary flags budgetExceeded: true', async () => {
    const offerRes = await apiJson('/api/offers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({
        applicationId: createdAppId,
        baseSalary: 999000000,
        allowance: 2000000,
        probationMonths: 2,
        probationRate: 85,
      }),
    });
    assert(offerRes.status === 200 || offerRes.status === 201, `Offer create failed: ${offerRes.status}`);
    assert(offerRes.data?.budgetExceeded === true, `Expected budgetExceeded=true, got ${offerRes.data?.budgetExceeded}`);
  });

  // 8. Pre-boarding PII Masking
  console.log('\n8. Pre-boarding PII Masking (BR-02)');
  await test('GET /api/preboarding/:id masks CCCD/bank for Recruiter and unmasks for Admin', async () => {
    const listRes = await apiJson('/api/preboarding', {
      headers: { Authorization: `Bearer ${recruiterAuth.token}` },
    });
    const list = Array.isArray(listRes.data) ? listRes.data : listRes.data?.items ?? [];
    assert(list.length > 0, 'Expected seeded preboarding records');
    const recId = list[0].id;

    const recView = await apiJson(`/api/preboarding/${recId}`, {
      headers: { Authorization: `Bearer ${recruiterAuth.token}` },
    });
    assert(recView.status === 200, `Recruiter preboarding view failed: ${recView.status}`);
    const maskedId = recView.data?.identity?.cccdNumber ?? '';
    assert(recView.data?.identity?.masked === true && String(maskedId).includes('*'), 'Expected masked PII for Recruiter');

    const adminView = await apiJson(`/api/preboarding/${recId}`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
    });
    assert(adminView.status === 200 && adminView.data?.identity?.masked === false, `Admin preboarding view failed: ${adminView.status}`);
  });

  // 9. Talent Pool Campaign Opt-out
  console.log('\n9. Talent Pool Campaign Opt-out (BR-06 / BR-11 / AC-42)');
  await test('Unsubscribed candidate is excluded from Talent Pool campaign', async () => {
    const poolsRes = await apiJson('/api/talent-pools', {
      headers: { Authorization: `Bearer ${recruiterAuth.token}` },
    });
    const pools = Array.isArray(poolsRes.data) ? poolsRes.data : poolsRes.data?.items ?? [];
    assert(pools.length > 0, 'Expected at least 1 talent pool');
    const poolId = pools[0].id;

    if (createdCandidateId) {
      await apiJson(`/api/talent-pools/${poolId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${recruiterAuth.token}`,
        },
        body: JSON.stringify({ candidateId: createdCandidateId, tags: ['E2E'] }),
      });

      const unsub = await apiJson('/api/public/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail }),
      });
      assert(unsub.status === 200 && unsub.data?.ok === true, `Unsubscribe failed: ${unsub.status}`);
    }

    const campRes = await apiJson(`/api/talent-pools/${poolId}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterAuth.token}`,
      },
      body: JSON.stringify({
        name: 'E2E Re-engagement Test',
        subject: 'Cơ hội mới tại TalentVision',
        body: 'Xin chào ứng viên tiềm năng!',
      }),
    });
    assert(campRes.status === 200 || campRes.status === 201, `Campaign failed: ${campRes.status}`);
    assert(campRes.data?.excludedCount >= 1, `Expected excludedCount >= 1, got ${campRes.data?.excludedCount}`);
  });

  // 10. Reports Summary & CSV Export
  console.log('\n10. Reports Summary & CSV Export');
  await test('GET /api/reports/summary & /api/reports/export?format=csv succeed', async () => {
    const sumRes = await apiJson('/api/reports/summary', {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
    });
    assert(sumRes.status === 200 && Array.isArray(sumRes.data?.funnel) && sumRes.data?.offer, `Summary failed: ${sumRes.status}`);

    const csvRes = await fetch(`${API_BASE}/api/reports/export?format=csv`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
    });
    assert(csvRes.status === 200, `CSV export failed: ${csvRes.status}`);
    const csvText = await csvRes.text();
    assert(csvText.includes('Mã hồ sơ'), 'Expected Vietnamese CSV header');
  });

  // 11. Reset Sample Data (NFR-L2)
  console.log('\n11. Reset Sample Data (NFR-L2)');
  await test('POST /api/admin/reset-sample-data leaves dev.db cleanly seeded', async () => {
    const resetRes = await apiJson('/api/admin/reset-sample-data', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminAuth.token}` },
    });
    assert(resetRes.status === 200, `Reset failed: ${resetRes.status}`);
  });

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal E2E runner error:', err);
  process.exit(1);
});
