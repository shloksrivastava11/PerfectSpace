import LedgerEntry from '../models/LedgerEntry.js'
// Writes an audit entry. A failed write must never undo a payment that already happened, so it is logged loudly
// (with the full entry, so it can be re-created by hand) instead of throwing.
export async function record(entry) {
  try { return await LedgerEntry.create(entry) }
  catch (e) { console.error('LEDGER WRITE FAILED - add this entry manually:', JSON.stringify(entry), e.message); return null }
}
