/**
 * Guideline & FAQ shown on Home. Source: the Flexben guideline from HR (redemption types and FAQ).
 * Text is plain data so HR can edit it without touching the component.
 * A bullet is a string or an array of segments: a string, { strong }, { bad } (red) or { u } (underlined).
 */

export const REDEMPTION = [
  { category: 'Electronic', icon: 'laptop', tone: 'blue', items: [
    { type: 'All types of electronics (excluding accessories)', note: 'Offline and online purchases must be made at an Official Store' },
  ] },
  { category: 'Personal Expenditure', icon: 'user', tone: 'violet', items: [
    { type: 'Supplements and basic vitamins' },
    { type: 'Annual medical check-up' },
    { type: 'AXA insurance products' },
    { type: 'Excess AXA Insurance Indonesia claim cost', note: 'With a statement from AXA Insurance Indonesia. Includes medicines that are not covered.' },
    { type: 'Personal development', note: 'Courses / training' },
  ] },
  { category: 'Holiday Trip', icon: 'plane', tone: 'sky', items: [
    { type: 'Hotel ticket', note: 'Room only, excluding other expenses' },
    { type: 'Flight ticket' },
    { type: 'Train ticket' },
    { type: 'Bus ticket' },
  ] },
  { category: 'Family', icon: 'users', tone: 'rose', items: [
    { type: 'Kids development', note: 'Courses / training, children’s school fees' },
    { type: 'Outpatient costs for parents (for single employees) and children' },
  ] },
  { category: 'SmartWorking', icon: 'desk', tone: 'teal', items: [
    { type: 'Supporting facilities for Smart Working / electronic products', note: 'Including Bluetooth headset, keyboard, mouse, work desk and chair, etc.' },
  ] },
  { category: 'Wellbeing Support', icon: 'heart', tone: 'pink', items: [
    { type: 'Teleconsultation / counselling / mental health programs', note: 'Includes consultation recommendations that are non-cosmetic and not weight-loss programs' },
    { type: 'Registered nutritionist and chiropractic' },
  ] },
  { category: 'Gift Card', icon: 'gift', tone: 'gold', items: [
    { type: 'TADA', note: 'TADA Gift Card redemption is subject to PPh21 (irregular tax) according to each employee’s tax bracket' },
  ] },
  { category: 'ESG', icon: 'leaf', tone: 'green', items: [
    { type: 'Vehicles that support ESG', note: 'Bicycles, electric bicycles, electric motorbikes, electric cars (excluding spare parts)' },
  ] },
];

export const GUIDELINE_FOOTNOTE = 'For more details, refer to the Flexben policy in HR Corner.';

export const LEAVE_TABLE = {
  columns: ['Grade', 'Type of leave', 'Service < 5 years', 'Service > 5 years', 'Service > 10 years'],
  rows: [
    ['2', 'Annual leave', '4 days', '6 days', '8 days'],
    ['3 – 7', 'Annual leave', '6 days', '8 days', '10 days'],
    ['8 – 11', 'Annual leave', '8 days', '10 days', '12 days'],
    ['12', 'Annual leave', '10 days', '12 days', '14 days'],
    ['All grades', 'Special reward leave', 'N/A', '12 days', 'N/A'],
  ],
};

const SLA_BULLETS = [
  'If the reimbursement is approved before the 9th (and/or following the payroll cut-off date) of the current month, the payment is processed in the same month.',
  'If the reimbursement is approved on the 9th or later (and/or following the payroll cut-off date) of the current month, the payment is processed in the following month.',
];

export const FAQ = [
  {
    q: 'What is the maximum number of leave days that can be exchanged?',
    table: LEAVE_TABLE,
  },
  {
    q: 'Can the benefits already exchanged during registration (leave / medical / term life) be changed (added, reduced and/or replaced)?',
    paragraphs: [
      'All benefits already exchanged during registration cannot be changed once the registration period has passed.',
      'Every employee is expected to be wise in using their own leave and medical limit.',
    ],
  },
  {
    q: 'I have an invoice dated 3 April that I want to reimburse. Is it allowed?',
    paragraphs: ['Yes. Invoices are valid for Flexben reimbursement starting 1 April 2026.'],
  },
  {
    q: 'How is Flexben calculated if an employee decides to resign?',
    paragraphs: [
      'The Flexben program is optional and non-normative. If an employee joins the program and exchanges leave, that leave can no longer be used by the employee.',
      'If the employee has already used the Flexben limit (already reimbursed), the employee cannot cancel the Flexben program and must return the reimbursed money on a pro-rata basis.',
      'The pro-rata calculation is provided by HR Service once the employee’s resignation document has been received by HR.',
    ],
  },
  {
    q: 'How long is the SLA of the Flexben reimbursement process?',
    bullets: SLA_BULLETS,
  },
  {
    q: 'How long is the SLA of the Flexben process for Gift Card redemption?',
    bullets: [
      ...SLA_BULLETS,
      'The payment is processed in the current month after the net amount is received from payroll, and the balance is topped up directly to the employee’s own voucher master number.',
    ],
    note: { title: 'Note', text: 'Employees cannot change their Flexben redemption choice from reimbursement to Gift Card, or the other way around.' },
  },
  {
    q: 'What are the invoice requirements for a Flexben reimbursement?',
    bullets: [
      'Shows the date of the invoice',
      'Shows the employee’s name as the buyer',
      ['Original invoice (printed / email invoice, ', { bad: 'not a handwritten invoice' }, ') with proof of payment (such as an ATM slip, mobile banking screen capture, EDC machine slip, credit card billing statement, etc.)'],
      ['The ', { u: 'official store' }, ' name is written on the invoice'],
      'Shows the amount / price of the purchased product',
      'Attach the warranty card for electronic product purchases',
    ],
  },
];

export const IMPORTANT = [
  'The Flexben program runs within the specified time. No extension will be given for any reason.',
  'Flexben registration and redemption are the responsibility of each employee.',
];
