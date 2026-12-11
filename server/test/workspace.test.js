import assert from 'node:assert/strict';
import { before, test } from 'node:test';

before(() => {
  Object.assign(process.env, { NODE_ENV: 'test', MONGODB_URI: 'mongodb://127.0.0.1/test', CLIENT_URL: 'http://localhost:5173', JWT_ACCESS_SECRET: 'a'.repeat(32), JWT_REFRESH_SECRET: 'b'.repeat(32), ENCRYPTION_KEY: 'a'.repeat(64) });
});

test('daily tracker includes current count snapshots when viewing a historical period', async t => {
  const { getDailyApplicationMatrix } = await import('../src/services/student.service.js');
  const { Student } = await import('../src/models/Student.js');
  const { ApplyHistory } = await import('../src/models/ApplyHistory.js');
  const lastApplicationUpdateDate = new Date('2026-10-05T00:00:00Z');
  const student = {
    _id: 'candidate-a', candidateName: 'Example Candidate',
    currentTotalApplicationCount: 950, previousDayApplicationCount: 940,
    lastApplicationUpdateDate,
  };
  const query = { populate: () => query, sort: async () => [student] };
  t.mock.method(Student, 'find', () => query);
  t.mock.method(ApplyHistory, 'find', () => ({ sort: async () => [{
    student: 'candidate-a', applicationDate: new Date('2026-08-10T00:00:00Z'),
    previousCount: 900, currentCount: 910, dailyCount: 10,
  }] }));
  t.mock.method(ApplyHistory, 'aggregate', async () => []);
  const result = await getDailyApplicationMatrix(
    { from: '2026-08-10', to: '2026-08-10' }, { role: 'admin' },
  );
  assert.equal(result.students[0].endingCount, 910);
  assert.equal(result.students[0].currentTotalApplicationCount, 950);
  assert.equal(result.students[0].previousDayApplicationCount, 940);
  assert.equal(result.students[0].lastApplicationUpdateDate, lastApplicationUpdateDate);
});

test('workspace restricts staff and candidates to their own records', async () => {
  const { workspaceScope } = await import('../src/services/workspace.service.js');
  assert.deepEqual(workspaceScope({ role: 'admin' }), { deletedAt: null });
  assert.deepEqual(workspaceScope({ role: 'staff', _id: 'staff-id' }), { deletedAt: null, createdBy: 'staff-id' });
  assert.deepEqual(workspaceScope({ role: 'student', student: 'candidate-id' }), { deletedAt: null, _id: 'candidate-id' });
  assert.throws(() => workspaceScope({ role: 'student' }), /No candidate profile/);
  assert.throws(() => workspaceScope({ role: 'unknown' }), /No candidate profile/);
});

test('workspace treats a recorded zero-count update as complete and fills missing chart days', async t => {
  const { getWorkspace } = await import('../src/services/workspace.service.js');
  const { Student } = await import('../src/models/Student.js');
  const { ApplyHistory } = await import('../src/models/ApplyHistory.js');
  const { businessDate } = await import('../src/utils/date.js');
  const query = rows => ({ select: () => query(rows), populate: () => query(rows), sort: () => query(rows), limit: () => query(rows), lean: async () => rows });
  t.mock.method(Student, 'distinct', async (_key, scope) => {
    assert.equal(scope.createdBy, 'staff-id');
    return ['candidate-a', 'candidate-b'];
  });
  t.mock.method(ApplyHistory, 'distinct', async (_key, scope) => {
    assert.deepEqual(scope.student.$in, ['candidate-a', 'candidate-b']);
    return ['candidate-a'];
  });
  t.mock.method(Student, 'aggregate', async () => [{ total: 2, active: 2, placed: 0, applications: 10 }]);
  t.mock.method(Student, 'countDocuments', async scope => {
    assert.equal(scope.createdBy, 'staff-id');
    assert.deepEqual(scope._id.$nin, ['candidate-a']);
    return 1;
  });
  t.mock.method(Student, 'find', () => query([{ _id: 'candidate-b' }]));
  t.mock.method(ApplyHistory, 'aggregate', async () => [{ _id: businessDate(), applications: 0 }]);
  t.mock.method(ApplyHistory, 'find', () => query([]));
  const result = await getWorkspace({ role: 'staff', _id: 'staff-id' });
  assert.equal(result.cards.updated, 1);
  assert.equal(result.cards.pending, 1);
  assert.equal(result.cards.todayApplications, 0);
  assert.equal(result.dailyTrend.length, 30);
  assert.ok(result.dailyTrend.every(row => row.applications === 0));
  assert.equal(result.attention[0]._id, 'candidate-b');
});

test('backfilling and correcting a past day shifts later totals once', async t => {
  const { default: mongoose } = await import('mongoose');
  const { updateApplicationCount } = await import('../src/services/student.service.js');
  const { ApplyHistory } = await import('../src/models/ApplyHistory.js');
  const { Student } = await import('../src/models/Student.js');
  const latest = { previousCount: 100, currentCount: 108, dailyCount: 8 };
  const student = { _id: 'one', currentTotalApplicationCount: 108, previousDayApplicationCount: 100,
    todayApplicationCount: 8, save: async () => {} };
  let earlier;
  t.mock.method(mongoose, 'startSession', async () => ({ withTransaction: fn => fn(), endSession: async () => {} }));
  t.mock.method(Student, 'findOne', () => ({ session: async () => student }));
  t.mock.method(ApplyHistory, 'findOne', filter => filter.applicationDate.$gt
    ? { sort: () => ({ session: async () => latest }) } : { session: async () => earlier });
  t.mock.method(ApplyHistory, 'updateMany', async (_filter, update) => {
    latest.previousCount += update.$inc.previousCount;
    latest.currentCount += update.$inc.currentCount;
  });
  t.mock.method(ApplyHistory, 'findOneAndUpdate', async (_filter, update) => {
    earlier = { ...update.$setOnInsert, ...update.$set };
    return earlier;
  });
  for (const daily of [12, 3, 3, 0]) {
    await updateApplicationCount('one', undefined, 'actor', 'staff', '', daily, '2024-01-01');
    assert.equal(earlier.dailyCount, daily);
    assert.equal(latest.previousCount, 100 + daily);
    assert.equal(latest.currentCount, 108 + daily);
    assert.equal(student.currentTotalApplicationCount, 108 + daily);
    assert.equal(student.todayApplicationCount, 8);
  }
});

test('owner alerts log only the selected channel when its contact is missing', async t => {
  const { sendAlerts } = await import('../src/services/recovery.service.js');
  const { RecoverySetting } = await import('../src/models/RecoverySetting.js');
  const { RecoveryCandidate } = await import('../src/models/RecoveryCandidate.js');
  const { RecoveryAlertLog } = await import('../src/models/RecoveryAlertLog.js');
  t.mock.method(RecoverySetting, 'findOneAndUpdate', async () => ({}));
  t.mock.method(RecoveryCandidate, 'find', () => ({ lean: async () => [] }));
  t.mock.method(RecoveryAlertLog, 'create', async row => row);
  const logs = await sendAlerts({ type: 'owner', channel: 'email' });
  assert.deepEqual(logs.map(row => row.channel), ['email']);
  await assert.rejects(sendAlerts({ channel: 'whatsapp' }), /coming soon/);
});

test('monthly reminders respect IST time and the last day of a short month', async t => {
  const { runMonthlyAlerts } = await import('../src/services/recovery.service.js');
  const { RecoverySetting } = await import('../src/models/RecoverySetting.js');
  const settings = { autoReminders: true, reminderDay: 31, reminderTime: '00:10' };
  t.mock.method(RecoverySetting, 'findOne', () => ({ select: async () => settings }));
  const claim = t.mock.method(RecoverySetting, 'findOneAndUpdate', async () => null);
  await runMonthlyAlerts(new Date('2026-02-27T18:39:00Z'));
  assert.equal(claim.mock.callCount(), 0);
  await runMonthlyAlerts(new Date('2026-02-27T18:40:00Z'));
  assert.equal(claim.mock.callCount(), 1);
  assert.equal(claim.mock.calls[0].arguments[1].$set.lastRunMonth, '2026-02');
  settings.lastRunMonth = '2026-02';
  await runMonthlyAlerts(new Date('2026-02-27T18:41:00Z'));
  assert.equal(claim.mock.callCount(), 1);
});

test('BD alert permission applies independently to logs, sends and retries', async () => {
  const { recoveryRouter } = await import('../src/routes/recovery.routes.js');
  for (const path of ['/alerts', '/alerts/logs', '/alerts/logs/:id/retry']) {
    const route = recoveryRouter.stack.find(layer => layer.route?.path === path).route;
    const check = route.stack[0].handle;
    for (const [user, expected] of [
      [{ role: 'bd_recovery', recoveryAccess: 'read_write' }, 403],
      [{ role: 'bd_recovery', recoveryAccess: 'read_only', recoveryAlerts: true }, 200],
      [{ role: 'staff', recoveryAlerts: true }, 403],
      [{ role: 'admin' }, 200],
    ]) {
      let status;
      check({ user }, {}, error => { status = error?.statusCode || 200; });
      assert.equal(status, expected, path);
    }
  }
});

test('candidate edits and standalone installments share totals and preserve each recorder', async t => {
  const { RecoveryCandidate } = await import('../src/models/RecoveryCandidate.js');
  const { updateCandidate, recordPayment } = await import('../src/services/recovery.service.js');
  const admin = '507f1f77bcf86cd799439011';
  const sagar = '507f1f77bcf86cd799439012';
  const candidate = new RecoveryCandidate({
    name: 'Example', surname: 'Candidate', mobile: '9999999999', technology: 'Java',
    company: 'Example', selectedDate: new Date(), totalAmount: 200000,
    advancePaidAmount: 15000, openingRole: 'admin', createdByName: 'Admin', createdBy: admin,
  });
  t.mock.method(RecoveryCandidate, 'findOne', () => ({ select: async () => candidate }));
  t.mock.method(candidate, 'save', () => candidate.validate());
  await updateCandidate(candidate.id, { installmentAmount: 25000 }, sagar, 'Sagar', 'bd_recovery');
  await recordPayment(candidate.id, { amount: 35000 }, admin, 'Admin', 'admin');
  assert.equal(candidate.paidAmount, 75000);
  assert.equal(candidate.pendingAmount, 125000);
  assert.deepEqual(candidate.payments.map(p => [p.amount, p.recorderName, p.recorderRole]), [
    [25000, 'Sagar', 'bd_recovery'], [35000, 'Admin', 'admin'],
  ]);
  assert.ok(candidate.payments.every(p => p.paidAt instanceof Date));
  await assert.rejects(updateCandidate(candidate.id, { advancePaidAmount: 75000 }, admin, 'Admin', 'admin'), /as installments/);
  await assert.rejects(recordPayment(candidate.id, { amount: 125001 }, admin, 'Admin', 'admin'), /Paid amount cannot exceed/);
});

test('individual installments and opening payment can be updated or deleted with total validation', async t => {
  const { RecoveryCandidate } = await import('../src/models/RecoveryCandidate.js');
  const { updatePayment, deletePayment } = await import('../src/services/recovery.service.js');
  const admin = '507f1f77bcf86cd799439011';
  const candidate = new RecoveryCandidate({
    name: 'Example', surname: 'Candidate', mobile: '9999999999', technology: 'Java',
    company: 'Example', selectedDate: new Date(), totalAmount: 200000,
    advancePaidAmount: 40000, openingRole: 'admin', createdByName: 'Admin', createdBy: admin,
    payments: [
      { amount: 25000, note: '2nd installment', recordedBy: admin, recorderName: 'Admin', recorderRole: 'admin' },
      { amount: 30000, note: '3rd installment', recordedBy: admin, recorderName: 'Admin', recorderRole: 'admin' },
    ],
  });
  t.mock.method(RecoveryCandidate, 'findOne', () => ({ select: async () => candidate }));
  t.mock.method(candidate, 'save', () => candidate.validate());

  const secondId = candidate.payments[0]._id.toString();
  await updatePayment(candidate.id, secondId, { amount: 50000, note: 'Updated 2nd' }, admin, 'Admin', 'admin');
  assert.equal(candidate.payments[0].amount, 50000);
  assert.equal(candidate.payments[0].note, 'Updated 2nd');
  assert.equal(candidate.paidAmount, 120000);

  await updatePayment(candidate.id, 'opening', { amount: 45000 }, admin, 'Admin', 'admin');
  assert.equal(candidate.advancePaidAmount, 45000);
  assert.equal(candidate.paidAmount, 125000);

  await assert.rejects(
    updatePayment(candidate.id, secondId, { amount: 150000 }, admin, 'Admin', 'admin'),
    /Paid amount cannot exceed/,
  );
  // Restore valid amount after failed validation mutated in-memory subdoc
  candidate.payments[0].amount = 50000;

  await deletePayment(candidate.id, candidate.payments[1]._id.toString(), admin, 'Admin');
  assert.equal(candidate.payments.length, 1);
  assert.equal(candidate.paidAmount, 95000);
});

test('owner email renders full installment and due-date table without summary cards', async () => {
  const { recoveryOwnerEmail } = await import('../src/utils/emailTemplates.js');
  const mail = recoveryOwnerEmail({
    total: 200000,
    paid: 65000,
    pending: 135000,
    logoUrl: 'https://example.com/logo.png',
    candidates: [
      {
        name: 'Rakesh Rajote',
        mobile: '8668495652',
        company: 'Accenture',
        totalAmount: 200000,
        paidAmount: 65000,
        pendingAmount: 135000,
        dueDate: new Date('2027-01-03T00:00:00.000Z'),
        status: 'Partially Paid',
        installments: [
          { label: '1st (Opening)', amount: 40000, date: new Date('2026-10-16T05:00:00.000Z') },
          { label: 'Inst #2', amount: 25000, date: new Date('2026-12-11T10:13:00.000Z') },
        ],
        lastPaymentAmount: 25000,
        lastPaymentDate: new Date('2026-12-11T10:13:00.000Z'),
      },
    ],
  });
  assert.match(mail.html, /Rakesh Rajote/);
  assert.match(mail.html, /Inst #2/);
  assert.match(mail.html, /LAST PAYMENT/);
  assert.match(mail.html, /DUE DATE/);
  assert.doesNotMatch(mail.html, /TOTAL RECEIVABLE<\/div>/);
});

test('due-date auto-alert sends only once on the candidate due date when enabled', async t => {
  const { RecoveryCandidate } = await import('../src/models/RecoveryCandidate.js');
  const { RecoverySetting } = await import('../src/models/RecoverySetting.js');
  const { RecoveryAlertLog } = await import('../src/models/RecoveryAlertLog.js');
  const { runDueDateAlerts } = await import('../src/services/recovery.service.js');

  t.mock.method(RecoverySetting, 'findOneAndUpdate', async () => ({
    key: 'bd-recovery',
    reminderTime: '09:00',
    paymentMobile: '9999999999',
    paymentUpi: 'test@upi',
  }));
  const doc = {
    _id: '507f1f77bcf86cd799439055',
    name: 'Rakesh',
    surname: 'Rajote',
    email: 'rakesh@example.com',
    totalAmount: 200000,
    advancePaidAmount: 65000,
    payments: [],
    dueDate: new Date('2027-01-03T00:00:00.000Z'),
    dueDateAlertEnabled: true,
    lastDueDateAlertDate: '',
  };
  t.mock.method(RecoveryCandidate, 'find', () => ({ lean: async () => [doc] }));
  let claimed = false;
  t.mock.method(RecoveryCandidate, 'findOneAndUpdate', async () => {
    if (claimed) return null;
    claimed = true;
    return doc;
  });
  const logged = [];
  t.mock.method(RecoveryAlertLog, 'create', async (payload) => {
    logged.push(payload);
    return payload;
  });
  // Before 09:00 IST -> should not send
  const earlyLogs = await runDueDateAlerts(new Date('2027-01-03T03:00:00.000Z')); // 08:30 IST
  assert.equal(earlyLogs.length, 0);
  // At 09:30 IST -> sends once (will log Failed in test env without SMTP, but attempts delivery once)
  const sentLogs = await runDueDateAlerts(new Date('2027-01-03T04:00:00.000Z')); // 09:30 IST
  assert.equal(sentLogs.length, 1);
  assert.equal(logged[0].recipient, 'rakesh@example.com');
  // Second run same day -> already claimed, skips
  const secondRun = await runDueDateAlerts(new Date('2027-01-03T05:00:00.000Z'));
  assert.equal(secondRun.length, 0);
});
