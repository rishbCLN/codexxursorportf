// Everything a visitor reads lives here, so personal details, links and copy
// can be swapped without touching any component. Fields marked TODO are
// placeholders waiting for real values; empty strings hide what they feed.

export const site = {
  name: 'Rishabh Kumar',
  initials: 'RK',
  role: 'Creative developer',
  shortBio: 'Creative developer and CSE student in India, designing and engineering expressive, high-performance work for the web.',
  location: 'Vellore, India',
  coords: ['12.9692° N', '79.1559° E'] as const,
  timeZone: 'Asia/Kolkata',
  timeZoneLabel: 'IST',
  email: 'rishabh.kumar2024@vitstudent.ac.in',
  github: 'https://github.com/rishbCLN',
  // TODO: add your LinkedIn profile URL. Left empty, every LinkedIn link stays hidden.
  linkedin: '',
  availability: 'Open to internships & freelance',
  year: new Date().getFullYear(),
}

export const nav = [
  { label: 'About', href: '#about' },
  { label: 'Work', href: '#work' },
  { label: 'Notes', href: '#research' },
  { label: 'Toolkit', href: '#toolkit' },
  { label: 'Contact', href: '#contact' },
]

export const socials = [
  { label: 'GitHub', href: site.github },
  { label: 'LinkedIn', href: site.linkedin },
  { label: 'Email', href: `mailto:${site.email}` },
].filter((link) => link.href)

export const projects = [
  {
    index: '01',
    title: 'MESH\nALERT',
    type: 'DISASTER TECH / MOBILE',
    year: '2026',
    description: 'An offline mesh communication app for disaster zones — devices relay messages peer-to-peer with no internet, then sync survivors to a live rescue map the moment any node reconnects.',
    tags: ['FLUTTER', 'DART', 'MESH'],
    theme: 'mesh',
    device: 'phone',
    platform: 'ANDROID / OFFLINE MESH',
    result: 'COMPANION LIVE MAP',
    repo: 'https://github.com/rishbCLN/mesh_net',
  },
  {
    index: '02',
    title: 'CIVIC\nLEDGER',
    type: 'WEB3 / CIVIC TECH',
    year: '2025',
    description: 'A civic-accountability dApp that records public infrastructure issues as append-only, cryptographically verifiable events — evidence on IPFS, history on-chain, nothing silently edited.',
    tags: ['REACT', 'SOLIDITY', 'IPFS'],
    theme: 'civic',
    device: 'laptop',
    platform: 'WEB / ETHEREUM SEPOLIA',
    result: 'LIVE ON SEPOLIA',
    repo: 'https://github.com/rishbCLN/civic-issue-reporting',
  },
  {
    index: '03',
    title: 'ZERO-DEP\nTOOLKIT',
    type: 'OPEN SOURCE / CLI',
    year: '2026',
    description: 'A growing suite of genuinely zero-dependency Node.js developer tools — a Pomodoro timer, snippet vault, JSON viewer, mock API, port killer, and more — each installable and auditable in seconds.',
    tags: ['NODE.JS', 'CLI', 'ZERO-DEPS'],
    theme: 'cli',
    device: 'laptop',
    platform: 'TERMINAL / NPM',
    result: '10+ OPEN-SOURCE TOOLS',
    repo: 'https://github.com/rishbCLN?tab=repositories',
  },
]

export const researchPapers = [
  {
    id: 'NOTE-01',
    title: 'MESSAGES WITHOUT A NETWORK',
    subtitle: 'Store-and-forward relay for phones cut off from the internet',
    field: 'OFFLINE-FIRST SYSTEMS',
    year: '2026',
    status: 'BUILD NOTES',
    accent: '#e7b65c',
    figure: 'mesh',
    abstract: 'Notes from building MeshAlert: when the towers are down, phones can still see each other over local radios. Each device carries messages a few hops further and syncs to a rescue map the instant any node touches the internet again.',
    quote: 'Connectivity is not binary. A dead network still has neighbours one hop away.',
    note: 'Working through the hard parts in the open — deduplicating messages that arrive by several paths, ageing out stale packets, and keeping the relay honest when devices join and leave the mesh constantly.',
    keywords: ['MESH', 'OFFLINE-FIRST', 'FLUTTER'],
  },
  {
    id: 'NOTE-02',
    title: 'HISTORY YOU CANNOT QUIETLY EDIT',
    subtitle: 'Recording civic issues as append-only, verifiable events',
    field: 'ON-CHAIN PROVENANCE',
    year: '2025',
    status: 'PROJECT WRITE-UP',
    accent: '#ff64bc',
    figure: 'archive',
    abstract: 'Notes from CivicLedger: a public-infrastructure tracker where every status change is a new immutable event. Evidence lives on IPFS, the trail lives on-chain, and nothing gets silently rewritten after the fact.',
    quote: 'Trust is cheap to claim and expensive to prove. Provenance flips that.',
    note: 'Learning where a blockchain actually earns its keep — cost per event on Sepolia, keeping large evidence off-chain via content addressing, and designing an interface that treats an audit trail as the main feature, not a footnote.',
    keywords: ['SOLIDITY', 'IPFS', 'ACCOUNTABILITY'],
  },
  {
    id: 'NOTE-03',
    title: 'THE CASE FOR ZERO DEPENDENCIES',
    subtitle: 'Building small Node tools you can actually read end to end',
    field: 'DEVELOPER TOOLING',
    year: '2026',
    status: 'ONGOING',
    accent: '#6df7ff',
    figure: 'type',
    abstract: 'Notes behind a growing set of zero-dependency CLI tools — a Pomodoro timer, snippet vault, JSON viewer, mock API, port killer. Each one installs in seconds and has a dependency tree you can audit over a coffee.',
    quote: 'Every dependency is a stranger you invite into your users\u2019 machines.',
    note: 'A practical exercise in restraint: reaching for the standard library first, keeping install size and supply-chain surface near zero, and treating a short, legible codebase as a feature rather than a limitation.',
    keywords: ['NODE.JS', 'CLI', 'ZERO-DEPS'],
  },
  {
    id: 'NOTE-04',
    title: 'SPENDING FRAMES WHERE THEY SHOW',
    subtitle: 'Keeping an expressive site fast on the phone in your hand',
    field: 'WEB PERFORMANCE',
    year: '2026',
    status: 'BUILD LOG',
    accent: '#ffad42',
    figure: 'field',
    abstract: 'Notes from building this portfolio: WebGL, scroll choreography, and motion are only worth it if they hold up on a mid-range phone. The goal is spending the compute budget where people can actually perceive it.',
    quote: 'The frame nobody notices is the cheapest frame you will ever render.',
    note: 'Chasing a smooth result on real hardware — deferring heavy scenes until they enter view, respecting reduced-motion and low-power hints, and cutting work the eye will never resolve.',
    keywords: ['WEBGL', 'R3F', 'PERFORMANCE'],
  },
  {
    id: 'NOTE-05',
    title: 'LEARNING IN PUBLIC',
    subtitle: 'Notes from a CSE student building to understand',
    field: 'FUNDAMENTALS',
    year: '2025',
    status: 'LEARNING LOG',
    accent: '#b8a0ff',
    figure: 'attention',
    abstract: 'A running log of the fundamentals under the projects — data structures, networking, and the parts of distributed systems that only click once you break something and have to fix it yourself.',
    quote: 'You do not really know a concept until a bug forces you to argue with it.',
    note: 'Writing things down as I learn them, keeping the rough edges visible instead of pretending the path was straight. The mistakes are usually the most useful part of the note.',
    keywords: ['DSA', 'NETWORKING', 'SELF-TAUGHT'],
  },
]

export const principles = [
  {
    number: '01',
    title: 'MOTION IS\nINFORMATION',
    body: 'Animation is not decoration. It explains hierarchy, establishes causality, and gives interfaces a physical logic people can understand.',
    accent: 'acid',
  },
  {
    number: '02',
    title: 'SPEED IS\nA FEATURE',
    body: 'Visual ambition means nothing if the work cannot move at sixty frames per second on the device already in someone’s hand.',
    accent: 'cyan',
  },
  {
    number: '03',
    title: 'SYSTEMS CREATE\nFREEDOM',
    body: 'Strong constraints make room for surprise. Every expressive moment should emerge from a coherent and maintainable foundation.',
    accent: 'pink',
  },
  {
    number: '04',
    title: 'DETAILS CARRY\nTHE IDEA',
    body: 'The final ten percent is where a digital product gains character: rhythm, sound, easing, copy, focus states, and edge cases.',
    accent: 'orange',
  },
]

export type Project = (typeof projects)[number]
export type ResearchPaper = (typeof researchPapers)[number]

// 01 / About. Each run is read word by word as it scrolls through the
// viewport; `accent` styles a run in the serif italic or the gold signal.
export const manifesto: { text: string; accent?: 'serif' | 'gold' }[] = [
  { text: 'I build' },
  { text: 'from first principles', accent: 'gold' },
  { text: 'to learn how systems really work, then shape them into things that feel' },
  { text: 'inevitable,', accent: 'serif' },
  { text: 'not familiar.' },
]

export const about = {
  lede: 'Working where engineering meets design: expressive, high-performance work for screens of every size, from WebGL scenes to offline-first mobile apps.',
  facts: [
    { label: 'Based in', value: 'Vellore, India' },
    { label: 'Studying', value: 'B.Tech CSE, VIT' },
    { label: 'Focus', value: 'Web, WebGL, mobile' },
    { label: 'Status', value: 'Open to internships' },
  ],
}

// Words that loop through the velocity marquee between sections.
export const marqueeWords = ['Selected work', 'Systems', 'Motion', 'WebGL', 'Mobile', 'Open source']

// Accent palette for uploaded PDF pages in the reading room.
export const ARCHIVE_ACCENTS = ['#e7b65c', '#ff64bc', '#6df7ff', '#ffad42', '#b8a0ff']
