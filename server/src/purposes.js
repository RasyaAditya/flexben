/**
 * Reimbursement purposes. needsPhone = Gift Card (only a phone number, no attachment).
 * needsFile = the invoice number AND an invoice PDF are required.
 * [code, label, needsPhone, needsFile]
 */
export const PURPOSES = [
  ['GFT', 'Gift Card', 1, 0],
  ['PEX', 'Personal Expenditure', 0, 1],
  ['FAM', 'Family', 0, 1],
  ['HOL', 'Holiday Trip', 0, 1],
  ['ELC', 'Electronic', 0, 1],
];
