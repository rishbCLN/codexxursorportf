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

// The page in order. Every section's label reads from this list.
export const sections = {
  about: 'About',
  work: 'Work',
  research: 'Notes',
  principles: 'Approach',
  toolkit: 'Toolkit',
  contact: 'Contact',
} as const

export const socials = [
  { label: 'GitHub', href: site.github },
  { label: 'LinkedIn', href: site.linkedin },
  { label: 'Email', href: `mailto:${site.email}` },
].filter((link) => link.href)

// `highlight` is the one fact worth knowing before opening the repo.
/* ---------------------------------------------------------------------------
   PROJECTS — the Work section reads only this list.

   To add a project, add one entry. The climb grows by one exhibit, the spiral
   gets taller, the rail gets a new mark and the page gets longer on its own.

   The 3D side of an entry:
   - artifact: the object on its pedestal.
       'amphora'  a terracotta vase; the emblems are painted round its body
       'stele'    a carved marble tablet; the emblems are carved into it
       'anvil'    a forge anvil with a hot bar and sparks
       'coin'     a big gold coin; the first emblem is struck on its face
     Leave it out and one is picked for you by position.
   - emblems: little pictures used by the vase, the tablet and the coin.
       phone, signal, pin, chain, cube, terminal, globe, gear, bolt, code
   - prop: a small meme object carved in marble or cast in gold that keeps the
     artifact company: 'cursor', 'shades', 'duck', or 'none'.
--------------------------------------------------------------------------- */

export type Artifact = 'amphora' | 'stele' | 'anvil' | 'coin'
export type Emblem = 'phone' | 'signal' | 'pin' | 'chain' | 'cube' | 'terminal' | 'globe' | 'gear' | 'bolt' | 'code'
export type Prop = 'cursor' | 'shades' | 'duck' | 'none'

export type Project = {
  id: string
  title: string // use \n to break the title into lines
  type: string
  year: string
  description: string
  tags: string[]
  platform: string
  highlight: string
  repo: string
  artifact?: Artifact
  emblems?: Emblem[]
  prop?: Prop
}

export const projects: Project[] = [
  {
    id: 'mesh',
    title: 'MESH\nALERT',
    type: 'Mobile app',
    year: '2026',
    description: 'An offline messaging app for disaster zones. Phones pass messages to each other without internet, and everything syncs to a live rescue map once any phone reconnects.',
    tags: ['Flutter', 'Dart', 'Mesh networking'],
    platform: 'Android',
    highlight: 'Live rescue map',
    repo: 'https://github.com/rishbCLN/mesh_net',
    artifact: 'amphora',
    emblems: ['phone', 'signal', 'phone', 'pin'],
    prop: 'cursor',
  },
  {
    id: 'civic',
    title: 'CIVIC\nLEDGER',
    type: 'Web app',
    year: '2025',
    description: 'A tracker for broken public infrastructure. Every update is saved as a new record that cannot be edited later: photos go to IPFS and the history is kept on Ethereum.',
    tags: ['React', 'Solidity', 'IPFS'],
    platform: 'Web',
    highlight: 'Deployed on Sepolia',
    repo: 'https://github.com/rishbCLN/civic-issue-reporting',
    artifact: 'stele',
    emblems: ['chain', 'cube', 'pin'],
    prop: 'shades',
  },
  {
    id: 'toolkit',
    title: 'ZERO-DEP\nTOOLKIT',
    type: 'Developer tools',
    year: '2026',
    description: 'Small Node.js command-line tools with no dependencies: a Pomodoro timer, a snippet manager, a JSON viewer, a mock API server and a port killer.',
    tags: ['Node.js', 'CLI'],
    platform: 'Terminal',
    highlight: 'Five tools so far',
    repo: 'https://github.com/rishbCLN?tab=repositories',
    artifact: 'anvil',
    emblems: ['terminal', 'gear'],
    prop: 'duck',
  },
]

// Write-ups shown in the Notes section. Each one is drawn onto a glass page in
// the 3D scene, so keep titles short.
/* ---------------------------------------------------------------------------
   NOTES — the write-ups. The Notes section reads only this list: each entry
   becomes one sheet of the paper scroll. To add a note, add an entry.

   - accent:  the highlighter colour used on this sheet
   - glyph:   the ink drawing beside the text, drawn as you scroll
              'network', 'chain', 'brackets', 'gauge', 'wave' or 'grid'
              (leave it out and one is picked by position)
   - margin:  a few words handwritten in the margin (optional)
--------------------------------------------------------------------------- */

export type Glyph = 'network' | 'chain' | 'brackets' | 'gauge' | 'wave' | 'grid'

export type Note = {
  id: string
  title: string
  field: string
  year: string
  accent: string
  abstract: string
  glyph?: Glyph
  margin?: string
}

export const researchPapers: Note[] = [
  {
    id: 'mesh',
    title: 'Messaging without a network',
    field: 'Offline-first',
    year: '2026',
    accent: '#e7b65c',
    abstract: 'Phones pass messages along over short-range radio when there is no signal, then upload them once any phone is back online.',
    glyph: 'network',
    margin: 'no signal, no problem',
  },
  {
    id: 'civic',
    title: 'Records that cannot be edited',
    field: 'Blockchain',
    year: '2025',
    accent: '#ff64bc',
    abstract: 'Every status change is saved as a new event, so the full history of each civic issue stays checkable.',
    glyph: 'chain',
    margin: 'by design',
  },
  {
    id: 'toolkit',
    title: 'Tools with no dependencies',
    field: 'Developer tools',
    year: '2026',
    accent: '#6df7ff',
    abstract: 'Small Node.js tools built on the standard library alone, each short enough to read in one sitting.',
    glyph: 'brackets',
    margin: 'just node',
  },
  {
    id: 'performance',
    title: 'Keeping 3D fast on phones',
    field: 'Web performance',
    year: '2026',
    accent: '#ffad42',
    abstract: 'Each 3D scene loads only when needed, pauses off screen and gets lighter on low-power phones.',
    glyph: 'gauge',
    margin: 'smooth or nothing',
  },
]

// How I work. Each principle is shown working, not just described: `demo`
// picks the small live demonstration drawn beside it (see approachDemos.tsx),
// and `proof` is the caption under that demonstration.
export type Demo = 'motion' | 'speed' | 'system' | 'details'
export type Principle = { id: string; title: string; body: string; accent: 'acid' | 'cyan' | 'pink' | 'orange'; demo: Demo; proof: string }

export const principles: Principle[] = [
  {
    id: 'motion',
    title: 'MOTION\nEXPLAINS',
    body: 'Animation shows where things come from and what changed. If it does neither, it goes.',
    accent: 'acid',
    demo: 'motion',
    proof: 'Every tile keeps the path it came in on',
  },
  {
    id: 'speed',
    title: 'FAST ON\nANY DEVICE',
    body: 'Heavy scenes load only when they are needed, and the motion stays smooth on phones and laptops alike.',
    accent: 'cyan',
    demo: 'speed',
    proof: 'Measured live, on the device you are using now',
  },
  {
    id: 'system',
    title: 'ONE\nSYSTEM',
    body: 'Shared rules for type, spacing and timing keep a project consistent as it grows.',
    accent: 'pink',
    demo: 'system',
    proof: 'One scale each for space, type and time',
  },
  {
    id: 'details',
    title: 'THE SMALL\nTHINGS',
    body: 'Focus states, loading states, empty states and copy get the same care as the first screen.',
    accent: 'orange',
    demo: 'details',
    proof: 'Look closer: focus, typing, loading, empty',
  },
]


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
