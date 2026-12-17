// ---------------------------------------------------------------------------
// Site content
//
// Every word, link and project on the site lives in this one file, so the
// whole portfolio can be re-written without touching a component. Fields
// marked `optional` can be left empty and the matching UI simply hides.
// ---------------------------------------------------------------------------

export type ProjectVisual = 'mesh' | 'ledger' | 'terminal'

export type Project = {
  id: string
  title: string
  kind: string
  year: string
  summary: string
  tags: string[]
  facts: { label: string; value: string }[]
  href: string
  /** Built-in animated artwork used when no screenshot is given. */
  visual: ProjectVisual
  /** optional: a screenshot or video poster in /public, e.g. "/work/meshalert.jpg". */
  image?: string
}

export type Note = {
  id: string
  title: string
  subtitle: string
  field: string
  year: string
  status: string
  abstract: string
  quote: string
  body: string
  keywords: string[]
}

export const site = {
  name: 'Rishabh Kumar',
  firstName: 'Rishabh',
  lastName: 'Kumar',
  initials: 'RK',
  role: 'Creative developer',
  intro:
    'Creative developer and computer science student in India, designing and engineering expressive, high-performance work for the web.',
  headline: ['Engineering', 'interfaces that'],
  headlineAccent: 'feel inevitable.',
  location: {
    city: 'Vellore, India',
    coords: ['12.9692° N', '79.1559° E'],
    timeZone: 'Asia/Kolkata',
    zoneLabel: 'IST',
  },
  availability: {
    open: true,
    label: 'Open to internships & freelance',
  },
  email: 'rishabh.kumar2024@vitstudent.ac.in',
  /** Links with an empty href are hidden. */
  socials: [
    { label: 'GitHub', href: 'https://github.com/rishbCLN' },
    { label: 'LinkedIn', href: '' },
    { label: 'X / Twitter', href: '' },
    { label: 'Résumé', href: '' },
  ],
}

export const about = {
  manifesto: [
    { text: 'I build from' },
    { text: 'first principles', accent: 'serif' as const },
    { text: 'to learn how systems really work, then shape them into things that feel' },
    { text: 'inevitable,', accent: 'gold' as const },
    { text: 'not familiar.' },
  ],
  bio: [
    'I work where engineering meets design: interfaces that move with intent, systems that hold up under real-world constraints, and code that stays readable long after the first commit.',
    'Most of what I make starts as a question about how something works. I build it from scratch until the answer is obvious, then polish it until it feels effortless.',
  ],
  facts: [
    { label: 'Based in', value: 'Vellore, India' },
    { label: 'Studying', value: 'B.Tech CSE, VIT' },
    { label: 'Focus', value: 'Web, motion & systems' },
    { label: 'Open to', value: 'Internships & freelance' },
  ],
}

export const projects: Project[] = [
  {
    id: '01',
    title: 'MeshAlert',
    kind: 'Disaster tech · Mobile',
    year: '2026',
    summary:
      'An offline mesh communication app for disaster zones. Phones relay messages peer-to-peer with no internet, then sync survivors to a live rescue map the moment any node reconnects.',
    tags: ['Flutter', 'Dart', 'Mesh networking'],
    facts: [
      { label: 'Platform', value: 'Android · offline mesh' },
      { label: 'Outcome', value: 'Companion live map' },
    ],
    href: 'https://github.com/rishbCLN/mesh_net',
    visual: 'mesh',
  },
  {
    id: '02',
    title: 'CivicLedger',
    kind: 'Web3 · Civic tech',
    year: '2025',
    summary:
      'A civic-accountability app that records public infrastructure issues as append-only, verifiable events. Evidence lives on IPFS, history lives on-chain, and nothing is silently edited.',
    tags: ['React', 'Solidity', 'IPFS'],
    facts: [
      { label: 'Platform', value: 'Web · Ethereum Sepolia' },
      { label: 'Outcome', value: 'Live on Sepolia' },
    ],
    href: 'https://github.com/rishbCLN/civic-issue-reporting',
    visual: 'ledger',
  },
  {
    id: '03',
    title: 'Zero-dep toolkit',
    kind: 'Open source · CLI',
    year: '2026',
    summary:
      'A growing suite of genuinely zero-dependency Node.js developer tools: a Pomodoro timer, snippet vault, JSON viewer, mock API, port killer and more, each installable and auditable in seconds.',
    tags: ['Node.js', 'CLI', 'Zero dependencies'],
    facts: [
      { label: 'Platform', value: 'Terminal · npm' },
      { label: 'Outcome', value: '10+ open-source tools' },
    ],
    href: 'https://github.com/rishbCLN?tab=repositories',
    visual: 'terminal',
  },
]

export const principles = [
  {
    title: 'Motion is information',
    body: 'Animation is not decoration. It explains hierarchy, shows cause and effect, and gives an interface a physical logic people understand without reading a word.',
  },
  {
    title: 'Speed is a feature',
    body: 'Visual ambition means nothing if it cannot hold sixty frames per second on the phone already in someone’s hand. Every effect has to earn its frame budget.',
  },
  {
    title: 'Systems create freedom',
    body: 'Strong constraints make room for surprise. Every expressive moment should grow out of a coherent, maintainable foundation rather than a pile of one-offs.',
  },
  {
    title: 'Details carry the idea',
    body: 'The last ten percent is where a product gains character: rhythm, easing, copy, focus states, empty states and the edge cases nobody plans for.',
  },
]

export const toolkit = [
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'C++', 'Dart', 'Solidity'] },
  { group: 'Interface', items: ['React', 'Next.js', 'Flutter', 'Tailwind', 'HTML & CSS', 'Figma'] },
  { group: 'Motion & 3D', items: ['Framer Motion', 'GSAP', 'Three.js', 'WebGL', 'Lenis', 'Vite'] },
  { group: 'Systems', items: ['Node.js', 'Ethereum', 'IPFS', 'Docker', 'GraphQL', 'Git'] },
]

export const notes: Note[] = [
  {
    id: 'N-01',
    title: 'Messages without a network',
    subtitle: 'Store-and-forward relay for phones cut off from the internet',
    field: 'Offline-first systems',
    year: '2026',
    status: 'Build notes',
    abstract:
      'Notes from building MeshAlert. When the towers are down, phones can still see each other over local radios. Each device carries messages a few hops further and syncs to a rescue map the instant any node touches the internet again.',
    quote: 'Connectivity is not binary. A dead network still has neighbours one hop away.',
    body: 'Working through the hard parts in the open: deduplicating messages that arrive by several paths, ageing out stale packets, and keeping the relay honest when devices join and leave the mesh constantly.',
    keywords: ['Mesh', 'Offline-first', 'Flutter'],
  },
  {
    id: 'N-02',
    title: 'History you cannot quietly edit',
    subtitle: 'Recording civic issues as append-only, verifiable events',
    field: 'On-chain provenance',
    year: '2025',
    status: 'Project write-up',
    abstract:
      'Notes from CivicLedger, a public-infrastructure tracker where every status change is a new immutable event. Evidence lives on IPFS, the trail lives on-chain, and nothing gets rewritten after the fact.',
    quote: 'Trust is cheap to claim and expensive to prove. Provenance flips that.',
    body: 'Learning where a blockchain actually earns its keep: cost per event on Sepolia, keeping large evidence off-chain through content addressing, and designing an interface that treats the audit trail as the main feature.',
    keywords: ['Solidity', 'IPFS', 'Accountability'],
  },
  {
    id: 'N-03',
    title: 'The case for zero dependencies',
    subtitle: 'Small Node tools you can read end to end',
    field: 'Developer tooling',
    year: '2026',
    status: 'Ongoing',
    abstract:
      'The thinking behind a growing set of zero-dependency CLI tools. Each one installs in seconds and has a dependency tree you can audit over a coffee.',
    quote: 'Every dependency is a stranger you invite onto your users’ machines.',
    body: 'A practical exercise in restraint: reaching for the standard library first, keeping install size and supply-chain surface near zero, and treating a short, legible codebase as a feature.',
    keywords: ['Node.js', 'CLI', 'Supply chain'],
  },
  {
    id: 'N-04',
    title: 'Spending frames where they show',
    subtitle: 'Keeping an expressive site fast on the phone in your hand',
    field: 'Web performance',
    year: '2026',
    status: 'Build log',
    abstract:
      'Motion and scroll choreography are only worth it if they hold up on a mid-range phone. The goal is to spend the compute budget where people can actually perceive it.',
    quote: 'The frame nobody notices is the cheapest frame you will ever render.',
    body: 'Animating only transform and opacity, pausing work that is off screen, respecting reduced-motion settings, and cutting everything the eye will never resolve.',
    keywords: ['Performance', 'Motion', 'Accessibility'],
  },
  {
    id: 'N-05',
    title: 'Learning in public',
    subtitle: 'Notes from a CSE student building to understand',
    field: 'Fundamentals',
    year: '2025',
    status: 'Learning log',
    abstract:
      'A running log of the fundamentals under the projects: data structures, networking, and the parts of distributed systems that only click once you break something and have to fix it.',
    quote: 'You do not really know a concept until a bug forces you to argue with it.',
    body: 'Writing things down as I learn them and keeping the rough edges visible instead of pretending the path was straight. The mistakes are usually the most useful part.',
    keywords: ['DSA', 'Networking', 'Distributed systems'],
  },
]

export const contact = {
  headline: ['Let’s build', 'something'],
  headlineAccent: 'real.',
  lede: 'Have a project, an internship or an idea that needs a builder? My inbox is open, and I usually reply within a day.',
}
