// One-time, safe to re-run: gives every old booking an exact `amountPaise` and creates the default commission/refund settings.
// Usage: node src/migrate-paise.js [--dry-run]
import 'dotenv/config'
import mongoose from 'mongoose'
import Booking from './models/Booking.js'
import Settings from './models/Settings.js'

const dry = process.argv.includes('--dry-run')
await mongoose.connect(process.env.MONGO_URI)
// raw collection on purpose: no hooks, and only documents that do not have the field yet
const todo = await Booking.collection.find({ amountPaise: { $exists: false } }, { projection: { amount: 1 } }).toArray()
console.log(`${todo.length} booking(s) need amountPaise${dry ? ' (dry run, nothing written)' : ''}`)
if (!dry && todo.length) {
  const res = await Booking.collection.bulkWrite(todo.map((b) => ({ updateOne: { filter: { _id: b._id, amountPaise: { $exists: false } }, update: { $set: { amountPaise: Math.round((b.amount || 0) * 100) } } } })))
  console.log(`updated ${res.modifiedCount}`)
}
if (!dry) console.log('settings:', JSON.stringify(await Settings.current()))
await mongoose.disconnect()
