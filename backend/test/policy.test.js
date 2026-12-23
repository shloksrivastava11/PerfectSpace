import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_POLICY as P, DEFAULT_COMMISSION_BPS, validateSettings, evaluateCancellation, checkInAt, PolicyError } from '../src/services/policy.js'

const moveIn = new Date('2026-12-05') // date-only value = UTC midnight
const checkIn = checkInAt(moveIn, 0)
const hoursBefore = (h) => new Date(checkIn.getTime() - h * 3600000)
const ev = (h, by = 'student', policy = P) => evaluateCancellation({ policy, by, totalPaise: 200000, moveInDate: moveIn, now: hoursBefore(h) })

test('check-in is 00:00 IST on the move-in date', () => assert.equal(checkIn.toISOString(), '2026-12-04T18:30:00.000Z'))
test('48+ hours: 100%', () => { assert.equal(ev(72).refundPaise, 200000); assert.equal(ev(48).percent, 100) })
test('24 to 48 hours: 75%', () => { assert.equal(ev(47.9).percent, 75); assert.equal(ev(24).refundPaise, 150000) })
test('under 24 hours: 50%', () => { assert.equal(ev(23.9).refundPaise, 100000); assert.equal(ev(0.5).percent, 50) })
test('after check-in: not allowed by default, allowed when the admin enables it', () => {
  const late = ev(-2); assert.equal(late.eligible, false); assert.equal(late.refundPaise, 0)
  assert.equal(ev(-2, 'student', { ...P, allowAfterCheckIn: true }).percent, 50)
})
test('owner reject / owner cancel refund per policy at any time', () => {
  assert.equal(ev(-5, 'owner_reject').refundPaise, 200000)
  assert.equal(ev(1, 'owner_cancel').percent, 100)
  assert.equal(ev(1, 'owner_cancel', { ...P, ownerCancelPercent: 90 }).refundPaise, 180000)
})
test('refund rounds down, never pays extra', () => {
  const r = evaluateCancellation({ policy: { ...P, tiers: [{ minHours: 0, percent: 33 }] }, by: 'student', totalPaise: 1001, moveInDate: moveIn, now: hoursBefore(100) })
  assert.equal(r.refundPaise, 330)
})
test('unknown cancellation type is refused', () => assert.throws(() => ev(10, 'nobody'), PolicyError))

test('default settings are valid', () => assert.deepEqual(validateSettings({ commissionBps: DEFAULT_COMMISSION_BPS, refundPolicy: P }).commissionBps, 1000))
test('bad settings are refused with a clear message', () => {
  const bad = (patch, bps = 1000) => assert.throws(() => validateSettings({ commissionBps: bps, refundPolicy: { ...P, ...patch } }), PolicyError)
  assert.throws(() => validateSettings({ commissionBps: 6000, refundPolicy: P }), PolicyError)
  assert.throws(() => validateSettings({ commissionBps: 10.5, refundPolicy: P }), PolicyError)
  bad({ tiers: [] })
  bad({ tiers: [{ minHours: 24, percent: 75 }, { minHours: 48, percent: 100 }, { minHours: 0, percent: 50 }] }) // wrong order
  bad({ tiers: [{ minHours: 48, percent: 50 }, { minHours: 0, percent: 100 }] }) // less notice, bigger refund
  bad({ tiers: [{ minHours: 48, percent: 100 }, { minHours: 12, percent: 50 }] }) // last tier not 0
  bad({ tiers: [{ minHours: 0, percent: 101 }] })
  bad({ ownerRejectPercent: -1 })
  bad({ allowAfterCheckIn: 'yes' })
  bad({ checkInHourIST: 24 })
})
