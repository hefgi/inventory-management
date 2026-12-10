// One display format for transaction ids, shared by the Finance table and the
// detail dialog. Numeric ids are zero-padded to 3 digits (7 -> "007"); string
// ids such as "TXN-2025-0901" are already longer and stay as they are.
// Only a missing id shows "-" (an id of 0 is valid and renders "000").
export function formatTransactionId(id) {
  if (id === null || id === undefined || id === '') return '-'
  return String(id).padStart(3, '0')
}
