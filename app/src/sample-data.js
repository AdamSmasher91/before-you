// Sample content for the demo. All names are made up.
const P_PREPARED = '<p>Prepared for [Customer name] by the Fernhollow Robotics partner team.</p>';
const P_PILOT = '<p>A 12-week pilot of Fernhollow pick-assist robots in one of your fulfilment sites, followed by a staged rollout across your network.</p>';
const LI_RESPONSE = '<li><p>Response time for critical incidents: 48 hours</p></li>';
const LI_TECH = '<li><p>On-site technician within 5 business days</p></li>';
const LI_QBR = '<li><p>Quarterly business review with your account team</p></li>';
const P_RATE = '<p>Pricing follows the 2024 partner rate card.</p>';
const P_ESCROW = '<p>Source code escrow: Fernhollow deposits the robot controller source code with an independent escrow agent for the term of the agreement.</p>';
const P_PAYMENT = '<p>Payment terms: net 30 days from invoice.</p>';
const UL_SLA = `<ul>${LI_RESPONSE}${LI_TECH}${LI_QBR}</ul>`;
const SEC_DATA = '<h2>Data and security</h2><p>Robot telemetry stays in your region, and your team signs in with your own identity provider.</p>';

export const MASTER_TITLE = 'Partner Proposal · Master (sample)';
export const PARENT_TITLE = 'Before You sample · Partner proposals';
export const PARENT_BODY = '<p>Sample pages created by the Before You app so you can try it. Remove them from Apps → Before You.</p>';

export const MASTER_BODY = [
  '<h2>Partner proposal</h2>',
  P_PREPARED,
  '<h2>What we propose</h2>',
  P_PILOT,
  '<h2>Service levels</h2>',
  UL_SLA,
  '<h2>Commercial terms</h2>',
  P_RATE,
  P_ESCROW,
  P_PAYMENT,
  '<h2>Next steps</h2>',
  '<p>Sign the pilot order form and book a site survey with our deployment team.</p>',
].join('');

const fill = (name) => ({ msg: `Customer details for ${name}`, ops: [['replace', '[Customer name]', name]] });
const noEscrow = (msg) => ({ msg, ops: [['replace', P_ESCROW, '']] });
const sla24 = (msg) => ({ msg, ops: [['replace', LI_RESPONSE, '<li><p>Response time for critical incidents: 24 hours</p></li>']] });
const rate2026 = (msg) => ({ msg, ops: [['replace', P_RATE, '<p>Pricing follows the 2026 partner rate card.</p>']] });
const dataSection = (msg) => ({ msg, ops: [['replace', `${LI_QBR}</ul>`, `${LI_QBR}</ul>${SEC_DATA}`]] });
const pilot = (weeks, msg) => ({ msg, ops: [['replace', 'A 12-week pilot', `A ${weeks}-week pilot`]] });

// Six earlier copies. Each step becomes one saved version with its own note.
export const COPIES = [
  {
    customer: 'Quillmark Retail',
    steps: [
      fill('Quillmark Retail'),
      noEscrow('Escrow is only for on-prem controllers. Removed.'),
      sla24('Our 2026 SLA is 24 hours, not 48.'),
      rate2026('New rate card since January.'),
      pilot(6, 'Customer wants a shorter pilot.'),
    ],
  },
  {
    customer: 'Tarnbrook Foods',
    steps: [
      fill('Tarnbrook Foods'),
      noEscrow('Legal: escrow is only offered with on-prem controllers.'),
      dataSection('They asked about data residency twice, so I added a section.'),
      sla24('48 hours is the old contract.'),
    ],
  },
  {
    customer: 'Osprey Lane Logistics',
    steps: [
      fill('Osprey Lane Logistics'),
      noEscrow('Dropped escrow, this is a cloud fleet.'),
      dataSection('Their security review needs a data section.'),
      rate2026('Rate card updated.'),
    ],
  },
  {
    customer: 'Hollis & Wren',
    steps: [
      fill('Hollis & Wren'),
      noEscrow('Removed escrow per legal.'),
      sla24('SLA is 24h now.'),
      dataSection('Every customer asks where telemetry is stored.'),
      rate2026('2026 prices.'),
    ],
  },
  {
    customer: 'Dunmarrow Health',
    steps: [
      fill('Dunmarrow Health'),
      noEscrow('No escrow for cloud deals.'),
      rate2026('Use the 2026 rate card.'),
      pilot(8, 'Pilot shortened to 8 weeks.'),
    ],
  },
  {
    customer: 'Ashgrove Labs',
    steps: [
      fill('Ashgrove Labs'),
      sla24('Promised 24h response on the call.'),
      dataSection('Added data residency for their IT team.'),
      rate2026('New rate card.'),
    ],
  },
];

export const copyTitle = (customer) => `Partner Proposal · ${customer} (sample)`;

// Escape the few characters that matter in storage format text.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function applyStep(storage, step) {
  let out = storage;
  for (const [op, from, to] of step.ops) {
    if (op !== 'replace') continue;
    const value = from === '[Customer name]' ? esc(to) : to;
    if (!out.includes(from)) throw new Error(`Sample step could not find: ${from.slice(0, 40)}`);
    out = out.split(from).join(value);
  }
  return out;
}

// All versions of one sample copy, first to last.
export function versionsFor(copy) {
  const versions = [{ number: 1, message: '', storage: MASTER_BODY }];
  let cur = MASTER_BODY;
  copy.steps.forEach((step, k) => {
    cur = applyStep(cur, step);
    versions.push({ number: k + 2, message: step.msg, storage: cur });
  });
  return versions;
}
