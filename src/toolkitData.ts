// The toolkit, grouped: one ring of the orbit per group. Free of three.js and
// icon imports so the Toolkit's text can read it without pulling either into
// the first chunk; toolkitOrbit.ts resolves each `si` slug to its real logo.

export type ToolkitTool = {
  name: string // short label shown in the DOM
  si: string // simple-icons named export, e.g. "siReact"
}

export type ToolkitCluster = {
  name: string
  accent: string
  items: ToolkitTool[]
}

export const TOOLKIT_CLUSTERS: ToolkitCluster[] = [
  {
    name: 'Languages',
    accent: '#e7b65c',
    items: [
      { name: 'TypeScript', si: 'siTypescript' },
      { name: 'JavaScript', si: 'siJavascript' },
      { name: 'Python', si: 'siPython' },
      { name: 'C++', si: 'siCplusplus' },
      { name: 'Dart', si: 'siDart' },
      { name: 'Solidity', si: 'siSolidity' },
    ],
  },
  {
    name: 'Front end',
    accent: '#ff7ac2',
    items: [
      { name: 'React', si: 'siReact' },
      { name: 'Next.js', si: 'siNextdotjs' },
      { name: 'Flutter', si: 'siFlutter' },
      { name: 'Tailwind', si: 'siTailwindcss' },
      { name: 'HTML', si: 'siHtml5' },
      { name: 'Figma', si: 'siFigma' },
    ],
  },
  {
    name: '3D and motion',
    accent: '#6df7ff',
    items: [
      { name: 'Three.js', si: 'siThreedotjs' },
      { name: 'WebGL', si: 'siWebgl' },
      { name: 'GSAP', si: 'siGreensock' },
      { name: 'Framer Motion', si: 'siFramer' },
      { name: 'Vite', si: 'siVite' },
      { name: 'Sass', si: 'siSass' },
    ],
  },
  {
    name: 'Back end',
    accent: '#b8a0ff',
    items: [
      { name: 'Node.js', si: 'siNodedotjs' },
      { name: 'Ethereum', si: 'siEthereum' },
      { name: 'IPFS', si: 'siIpfs' },
      { name: 'Docker', si: 'siDocker' },
      { name: 'GraphQL', si: 'siGraphql' },
      { name: 'Git', si: 'siGit' },
    ],
  },
]

type ToolkitFlatTool = ToolkitTool & { cluster: number; local: number; accent: string }

// Every tool in one list, tagged with its group and its place in that group
// (its slot on the ring).
export const TOOLKIT_TOOLS: ToolkitFlatTool[] = TOOLKIT_CLUSTERS.flatMap((cluster, c) =>
  cluster.items.map((tool, local) => ({ ...tool, cluster: c, local, accent: cluster.accent })),
)
