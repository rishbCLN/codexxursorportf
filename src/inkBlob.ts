// An ink blot: a circle with a soft, uneven edge (amp, a fraction of the
// radius) that keeps creeping as v changes. Used where Notes ends in spilled
// ink, and where that ink gathers back up on the way into the Toolkit.
export function inkBlob(cx: number, cy: number, r: number, seed: number, v: number, amp: number) {
  const k = 72
  const p1 = seed * 1.7
  const p2 = seed * 2.3
  const p3 = seed * 0.9
  const pts: [number, number][] = []
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2
    const n = 0.35 * Math.sin(3 * a + p2) + 0.3 * Math.sin(5 * a + p1 + v * 0.05) + 0.2 * Math.sin(9 * a + p2 - v * 0.07) + 0.15 * Math.sin(17 * a + p3 + v * 0.11)
    const rr = r * (1 + amp * n)
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr])
  }
  // smooth closed curve through the midpoints
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let d = ''
  for (let i = 0; i < k; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % k]
    const m = mid(a, b)
    if (i === 0) {
      const m0 = mid(pts[k - 1], a)
      d += `M${m0[0].toFixed(1)},${m0[1].toFixed(1)}`
    }
    d += ` Q${a[0].toFixed(1)},${a[1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`
  }
  return d + 'Z'
}

