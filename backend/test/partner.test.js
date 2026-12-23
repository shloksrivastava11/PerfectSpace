import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanPost, buildFilter, hasContactInfo, firstName, PartnerError } from '../src/services/partner-core.js'

const now = new Date('2026-12-07T10:00:00Z')
const ok = { myGender: 'female', lookingFor: 'female', city: ' Noida ', area: 'Sector 62', budget: '8000', moveInDate: '2026-12-20', roomType: 'Double Sharing', occupation: 'student', food: 'veg', smoker: false, sleep: 'early', about: 'Quiet, clean, 2nd year MCA.' }
const bad = (patch, re) => assert.throws(() => cleanPost({ ...ok, ...patch }, now), (e) => e instanceof PartnerError && (!re || re.test(e.message)))

test('a good post is cleaned and gets an expiry', () => {
  const p = cleanPost(ok, now)
  assert.equal(p.city, 'Noida'); assert.equal(p.budget, 8000); assert.equal(p.smoker, false)
  assert.equal(p.expiresAt.toISOString(), '2027-01-21T10:00:00.000Z') // 45 days later
})
test('defaults apply for optional choices', () => {
  const p = cleanPost({ ...ok, lookingFor: undefined, roomType: undefined, food: undefined, sleep: undefined, smoker: undefined, area: undefined }, now)
  assert.deepEqual([p.lookingFor, p.roomType, p.food, p.sleep, p.smoker, p.area], ['any', 'any', 'any', 'flexible', false, ''])
})
test('bad values are refused', () => {
  bad({ budget: 500 }, /Budget/); bad({ budget: 8000.5 }, /Budget/); bad({ budget: 'abc' }, /Budget/)
  bad({ myGender: 'robot' }, /gender/); bad({ occupation: 'x' }, /occupation/); bad({ roomType: 'Palace' }, /room type/)
  bad({ city: '' }, /City/); bad({ city: 'x' }, /City/)
  bad({ moveInDate: '2026-12-01' }, /move-in/); bad({ moveInDate: '2028-01-01' }, /move-in/); bad({ moveInDate: 'soon' }, /move-in/)
  bad({ about: 'x'.repeat(501) }, /too long/)
})
test('today is a valid move-in date', () => assert.ok(cleanPost({ ...ok, moveInDate: '2026-12-07' }, now)))
test('phone numbers, emails and links are not allowed in the post', () => {
  for (const s of ['call me 98765 43210', 'whatsapp 9876-543-210', '+91 (987) 654-3210', 'mail me at a@b.com', 'see www.example.com', 'http://x.y']) {
    assert.equal(hasContactInfo(s), true, s); bad({ about: s }, /chat/)
  }
  for (const s of ['budget 8000, 2 beds, 3rd floor', 'I am 21 and study in 2nd year', 'Room no 204, sector 62']) assert.equal(hasContactInfo(s), false, s)
})
test('first name only', () => { assert.equal(firstName('Priya Sharma'), 'Priya'); assert.equal(firstName('  '), 'Student'); assert.equal(firstName(undefined), 'Student') })

test('filters', () => {
  const f = buildFilter({ where: 'sector 62, noida', gender: 'female', food: 'veg', smoker: 'no', roomType: 'Double Sharing', minBudget: '5000', maxBudget: '9000', occupation: 'student' }, now)
  assert.equal(f.status, 'active'); assert.deepEqual(f.expiresAt, { $gt: now })
  assert.equal(f.$and.length, 3) // sector, 62, noida: every word must match city or area
  assert.equal(f.myGender, 'female'); assert.deepEqual(f.food, { $in: ['veg', 'any'] }); assert.equal(f.smoker, false)
  assert.deepEqual(f.roomType, { $in: ['Double Sharing', 'any'] }); assert.deepEqual(f.budget, { $gte: 5000, $lte: 9000 }); assert.equal(f.occupation, 'student')
})
test('invalid filter values are ignored and regex characters are escaped', () => {
  const f = buildFilter({ gender: 'x', food: 'pizza', smoker: 'maybe', roomType: 'any', maxBudget: '-5', minBudget: 'abc', where: 'a.*(b' }, now)
  assert.deepEqual(Object.keys(f).sort(), ['$and', 'expiresAt', 'status'])
  assert.equal(f.$and.length, 2) // punctuation is dropped, so only the words 'a' and 'b' are searched
  assert.doesNotThrow(() => f.$and.forEach((c) => c.$or[0].city.test('x')))
})
