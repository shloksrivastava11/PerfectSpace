import test from 'node:test'
import assert from 'node:assert/strict'
process.env.JWT_SECRET = 'test-secret'
const { newCode, hashCode, planSend, emailText, COOLDOWN_MS, HOUR_MS, MAX_SENDS } = await import('../src/services/otp-core.js')

test('codes are always 6 digits', () => { for (let i = 0; i < 3000; i++) assert.match(newCode(), /^\d{6}$/) })
test('hash depends on purpose, email and code, and never contains the code', () => {
  const h = hashCode('register', 'a@x.com', '123456')
  assert.equal(h, hashCode('register', 'a@x.com', '123456'))
  assert.notEqual(h, hashCode('reset', 'a@x.com', '123456'))
  assert.notEqual(h, hashCode('register', 'b@x.com', '123456'))
  assert.notEqual(h, hashCode('register', 'a@x.com', '123457'))
  assert.equal(h.includes('123456'), false)
})
test('first OTP is allowed', () => assert.deepEqual(planSend(undefined, 1000), { ok: true, windowStart: 1000, sentCount: 1 }))
test('a second OTP within 60 seconds is refused, after 60 seconds allowed', () => {
  const rec = { lastSentAt: 0, windowStart: 0, sentCount: 1 }
  assert.equal(planSend(rec, 30000).ok, false)
  assert.match(planSend(rec, 30000).message, /30 seconds/)
  assert.deepEqual(planSend(rec, COOLDOWN_MS), { ok: true, windowStart: 0, sentCount: 2 })
})
test('at most 5 OTP emails per hour, then a fresh hour starts', () => {
  const rec = { lastSentAt: 10 * 60000, windowStart: 0, sentCount: MAX_SENDS }
  assert.equal(planSend(rec, 20 * 60000).ok, false)
  assert.match(planSend(rec, 20 * 60000).message, /40 minutes/)
  assert.deepEqual(planSend(rec, HOUR_MS + 1), { ok: true, windowStart: HOUR_MS + 1, sentCount: 1 })
})
test('emails contain the code and tell people to ignore it if they did not ask', () => {
  for (const p of ['register', 'reset']) { const e = emailText(p, '654321'); assert.ok(e.text.includes('654321') && /ignore/i.test(e.text) && e.subject) }
})
