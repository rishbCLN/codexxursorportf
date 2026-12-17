// Everything a visitor reads lives here, so personal details, links and copy
// can be swapped without touching any component. Fields marked TODO are
// placeholders waiting for real values; empty strings hide what they feed.

export const site = {
  name: 'Rishabh Kumar',
  initials: 'RK',
  role: 'Creative developer',
  shortBio: 'Creative developer and computer science student in Vellore, India.',
  location: 'Vellore, India',
  timeZone: 'Asia/Kolkata',
  timeZoneLabel: 'IST',
  email: 'rishabh.kumar2024@vitstudent.ac.in',
  github: 'https://github.com/rishbCLN',
  // TODO: add your LinkedIn profile URL. Left empty, every LinkedIn link stays hidden.
  linkedin: '',
  availability: 'Open to internships and freelance',
  year: new Date().getFullYear(),
}

// The page in order. Section labels and the menu both read from this list,
// so the two can never drift apart.
export const sections = {
  about: 'About',
  work: 'Work',
  research: 'Notes',
  principles: 'Approach',
  toolkit: 'Toolkit',
  contact: 'Contact',
} as const

export const nav = (Object.keys(sections) as (keyof typeof sections)[]).map((id) => ({ label: sections[id], href: `#${id}` }))

export const socials = [
  { label: 'GitHub', href: site.github },
  { label: 'LinkedIn', href: site.linkedin },
  { label: 'Email', href: `mailto:${site.email}` },
].filter((link) => link.href)

// `highlight` is the one fact worth knowing before opening the repo.
export const projects = [
  {
    id: 'mesh',
    title: 'MESH\nALERT',
    type: 'Mobile app',
    year: '2026',
    description: 'An offline messaging app for disaster zones. Phones pass messages to each other without internet, and everything syncs to a live rescue map once any phone reconnects.',
    tags: ['Flutter', 'Dart', 'Mesh networking'],
    theme: 'mesh',
    device: 'phone',
    platform: 'Android',
    highlight: 'Live rescue map',
    repo: 'https://github.com/rishbCLN/mesh_net',
  },
  {
    id: 'civic',
    title: 'CIVIC\nLEDGER',
    type: 'Web app',
    year: '2025',
    description: 'A tracker for broken public infrastructure. Every update is saved as a new record that cannot be edited later: photos go to IPFS and the history is kept on Ethereum.',
    tags: ['React', 'Solidity', 'IPFS'],
    theme: 'civic',
    device: 'laptop',
    platform: 'Web',
    highlight: 'Deployed on Sepolia',
    repo: 'https://github.com/rishbCLN/civic-issue-reporting',
  },
  {
    id: 'toolkit',
    title: 'ZERO-DEP\nTOOLKIT',
    type: 'Developer tools',
    year: '2026',
    description: 'Small Node.js command-line tools with no dependencies: a Pomodoro timer, a snippet manager, a JSON viewer, a mock API server and a port killer.',
    tags: ['Node.js', 'CLI'],
    theme: 'cli',
    device: 'laptop',
    platform: 'Terminal',
    highlight: 'Five tools so far',
    repo: 'https://github.com/rishbCLN?tab=repositories',
  },
]

// Write-ups shown in the Notes section. Each one is drawn onto a glass page in
// the 3D scene, so keep titles short.
export const researchPapers = [
  {
    id: 'mesh',
    title: 'Messaging without a network',
    subtitle: 'How phones relay messages when the towers are down',
    field: 'Offline-first',
    year: '2026',
    accent: '#e7b65c',
    abstract: 'Phones can still reach each other over short-range radio when there is no signal. In MeshAlert each phone carries messages a few hops further, drops duplicates that arrive by more than one route, and uploads everything once any phone gets back online.',
    keywords: ['Mesh', 'Offline-first', 'Flutter'],
  },
  {
    id: 'civic',
    title: 'Records that cannot be edited',
    subtitle: 'Keeping an honest history of civic issues',
    field: 'Blockchain',
    year: '2025',
    accent: '#ff64bc',
    abstract: 'CivicLedger saves every status change as a new event instead of overwriting the old one. Photos are stored on IPFS and only their hashes go on chain, which keeps each update cheap while the full history stays checkable.',
    keywords: ['Solidity', 'IPFS'],
  },
  {
    id: 'toolkit',
    title: 'Tools with no dependencies',
    subtitle: 'Small command-line tools you can read end to end',
    field: 'Developer tools',
    year: '2026',
    accent: '#6df7ff',
    abstract: 'Each tool in the set uses only the Node.js standard library. That keeps installs fast, leaves nothing third-party to audit, and keeps every tool short enough to read in one sitting.',
    keywords: ['Node.js', 'CLI'],
  },
  {
    id: 'performance',
    title: 'Keeping 3D fast on phones',
    subtitle: 'Notes from building this site',
    field: 'Web performance',
    year: '2026',
    accent: '#ffad42',
    abstract: 'Every 3D scene on this site loads only when it is about to be seen and stops drawing once it scrolls away. Lower-powered devices get a lighter version, and reduced-motion settings are respected throughout.',
    keywords: ['WebGL', 'React Three Fiber'],
  },
]

export const principles = [
  {
    id: 'motion',
    title: 'MOTION\nEXPLAINS',
    body: 'Animation shows where things come from and what changed. If it does neither, it goes.',
    accent: 'acid',
  },
  {
    id: 'speed',
    title: 'FAST ON\nANY DEVICE',
    body: 'Heavy scenes load only when they are needed, and every page respects reduced-motion settings.',
    accent: 'cyan',
  },
  {
    id: 'system',
    title: 'ONE\nSYSTEM',
    body: 'Shared rules for type, spacing and timing keep a project consistent as it grows.',
    accent: 'pink',
  },
  {
    id: 'details',
    title: 'THE SMALL\nTHINGS',
    body: 'Focus states, loading states, empty states and copy get the same care as the first screen.',
    accent: 'orange',
  },
]

export type Project = (typeof projects)[number]
export type ResearchPaper = (typeof researchPapers)[number]

// About. The paragraph is read word by word as it scrolls through the
// viewport; `accent` styles a run in the serif italic or the gold signal.
export const manifesto: { text: string; accent?: 'serif' | 'gold' }[] = [
  { text: 'I take a product' },
  { text: 'from the first sketch', accent: 'gold' },
  { text: 'to the code that ships, and I care most about how it' },
  { text: 'moves', accent: 'serif' },
  { text: 'and how fast it feels.' },
]

export const about = {
  lede: 'I study computer science at VIT. Most of my work is front end and 3D for the web, with mobile and blockchain projects along the way.',
  facts: [
    { label: 'Based in', value: 'Vellore, India' },
    { label: 'Studying', value: 'B.Tech CSE, VIT' },
    { label: 'Focus', value: 'Web, 3D, mobile' },
    { label: 'Available for', value: 'Internships, freelance' },
  ],
}

// Accent palette for uploaded PDF pages in the reading room.
export const ARCHIVE_ACCENTS = ['#e7b65c', '#ff64bc', '#6df7ff', '#ffad42', '#b8a0ff']
