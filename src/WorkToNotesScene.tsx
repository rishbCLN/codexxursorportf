import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { useMotionValue } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import type { Project } from './content'
import WorkClimb from './WorkClimb'
import { LAUREL_LEAVES, laurelLeaf, laurelLeafGeometry, laurelStemGeometry, useGold, useLeafGold } from './workMaterials'
import { ANG, LEAD, columnTop } from './workPath'

/* ---------------------------------------------------------------------------
   WORK → NOTES (3D). Leaves become leaves.

   The climb ends on the gold laurel at the summit. Here the same scene holds
   that last frame, then a wind gets up: the wreath's gold leaves let go one
   by one, tumble out and up, and as they turn in the air each one flattens
   and opens out into a leaf of paper: the same shape at first, still gold,
   then widening as its colour cools from gold to paper, so there is no swap. The camera tilts up after them, the paper leaves come
   streaming at the lens, and the last one lands flat across the whole screen,
   which is where the Notes section, all paper, begins.
--------------------------------------------------------------------------- */

const smooth = THREE.MathUtils.smoothstep
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

function LeafStorm({ p, n }: { p: MotionValue<number>; n: number }) {
  const leaves = useRef<THREE.InstancedMesh>(null)
  const pages = useRef<THREE.InstancedMesh>(null)
  const stems = useRef<THREE.Mesh>(null)
  const gold = useLeafGold()
  const stemGold = useGold(0.22)
  const { leafGeo, pageGeo, stemGeo, paper, stemMat, seeds, base } = useMemo(() => {
    const leafGeo = laurelLeafGeometry()
    const stemGeo = laurelStemGeometry()
    const pageGeo = new THREE.PlaneGeometry(1, 1.36, 1, 1)
    // The paper takes each page's own colour (gold while it is still a leaf,
    // paper once it has opened out), for its glow as well as its body.
    const paper = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.35, roughness: 0.7, metalness: 0.12, side: THREE.DoubleSide })
    paper.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance *= vColor.rgb;\n#endif')
    }
    const stemMat = stemGold.clone()
    stemMat.transparent = true
    const seeds = Array.from({ length: LAUREL_LEAVES }, (_, i) => {
      const r = (k: number) => {
        const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
        return v - Math.floor(v)
      }
      return { delay: (i / LAUREL_LEAVES) * 0.16 + r(1) * 0.04, spin: new THREE.Vector3(r(2) - 0.5, r(3) - 0.5, r(4) - 0.5).multiplyScalar(9), sx: r(5) * 2 - 1, sy: r(6) * 2 - 1, lane: r(7) }
    })
    const base = Array.from({ length: LAUREL_LEAVES }, (_, i) => laurelLeaf(i))
    return { leafGeo, pageGeo, stemGeo, paper, stemMat, seeds, base }
  }, [stemGold])

  const tmp = useMemo(
    () => ({
      wreath: new THREE.Matrix4(),
      m: new THREE.Matrix4(),
      pos: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      s: new THREE.Vector3(),
      out: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      center: new THREE.Vector3(),
      e: new THREE.Euler(),
      spinQ: new THREE.Quaternion(),
      camQ: new THREE.Quaternion(),
      fwd: new THREE.Vector3(),
      right: new THREE.Vector3(),
      camUp: new THREE.Vector3(),
      target: new THREE.Vector3(),
      look: new THREE.Vector3(),
      turn: new THREE.Quaternion(),
      z: new THREE.Vector3(0, 0, 1),
      col: new THREE.Color(),
      goldCol: new THREE.Color('#d6a447'),
      paperCol: new THREE.Color('#ece6d6'),
    }),
    [],
  )

  // Give the pages their colour from the start, so the material is built with
  // per-page colour once rather than rebuilt on the first frame of the storm.
  useEffect(() => {
    const P = pages.current
    if (!P) return
    for (let i = 0; i < LAUREL_LEAVES; i++) P.setColorAt(i, tmp.goldCol)
    if (P.instanceColor) P.instanceColor.needsUpdate = true
  }, [tmp])
  useEffect(() => () => stemMat.dispose(), [stemMat])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const x = p.get()
    const cam = state.camera
    const top = columnTop(n)

    // The camera tilts up after the leaves (the rig has just placed it on the
    // summit frame; this runs after it).
    const lift = smooth(x, 0.1, 0.62)
    tmp.center.set(0, top + 1.9, 0)
    cam.position.y += lift * 2.2
    tmp.look.copy(tmp.center).addScaledVector(tmp.up, lift * 4.2)
    cam.lookAt(tmp.look)
    cam.updateMatrixWorld()
    cam.getWorldDirection(tmp.fwd)
    tmp.right.setFromMatrixColumn(cam.matrixWorld, 0)
    tmp.camUp.setFromMatrixColumn(cam.matrixWorld, 1)
    cam.getWorldQuaternion(tmp.camQ)

    // the wreath, exactly as the climb draws it
    tmp.e.set(Math.sin(t * 0.4) * 0.08, Math.PI / 2 - (n * ANG - LEAD) + Math.sin(t * 0.25) * 0.25, 0)
    tmp.q.setFromEuler(tmp.e)
    tmp.pos.set(0, top + 1.9 + Math.sin(t * 0.7) * 0.06, 0)
    tmp.wreath.compose(tmp.pos, tmp.q, tmp.s.set(1, 1, 1))

    // The stems stay with the wreath and dim away as the leaves leave them.
    const S = stems.current
    if (S) {
      S.matrix.copy(tmp.wreath)
      stemMat.opacity = 1 - smooth(x, 0.16, 0.42)
      S.visible = stemMat.opacity > 0.01
    }

    const L = leaves.current
    const P = pages.current
    if (!L || !P) return
    for (let i = 0; i < LAUREL_LEAVES; i++) {
      const sd = seeds[i]
      tmp.m.multiplyMatrices(tmp.wreath, base[i])
      tmp.m.decompose(tmp.pos, tmp.q, tmp.s)
      // 1. the gust: out from the wreath's centre, up, and tumbling
      const g = clamp01((x - 0.1 - sd.delay) / 0.34)
      const g2 = g * g
      tmp.out.copy(tmp.pos).sub(tmp.center).normalize()
      tmp.pos.addScaledVector(tmp.out, g2 * 3.4).addScaledVector(tmp.up, g * 2.6 + g2 * 1.4).addScaledVector(tmp.right, sd.sx * g2 * 1.6)
      tmp.e.set(sd.spin.x * g2, sd.spin.y * g2, sd.spin.z * g2)
      tmp.spinQ.setFromEuler(tmp.e)
      tmp.q.multiply(tmp.spinQ)
      // 2. they turn into paper, slowly: the leaf hands over to a flat page
      // of the same shape, still gold, which then opens out and cools to paper.
      const m = smooth(x, 0.3 + sd.delay * 0.8, 0.58 + sd.delay * 0.8)
      const leafSize = tmp.s.x
      // 3. and come streaming at the lens; the first one lands across it
      const k = smooth(x, 0.5 + sd.lane * 0.22, 0.86 + (i === 0 ? 0.04 : sd.lane * 0.06))
      if (k > 0) {
        const hero = i === 0
        const dist = hero ? THREE.MathUtils.lerp(7, 0.42, k) : THREE.MathUtils.lerp(7 + sd.lane * 5, -1.5, k)
        tmp.target
          .copy(cam.position)
          .addScaledVector(tmp.fwd, dist)
          .addScaledVector(tmp.right, hero ? 0 : sd.sx * 2.4 * (1 - k * 0.4))
          .addScaledVector(tmp.camUp, hero ? 0 : sd.sy * 1.5 * (1 - k * 0.4))
        tmp.pos.lerp(tmp.target, k)
        tmp.q.slerp(tmp.camQ, hero ? k : k * 0.6)
      }
      // leaf out, page in: the leaf fades into the page over the first part
      tmp.s.setScalar(leafSize * (1 - smooth(m, 0.1, 0.5)))
      tmp.m.compose(tmp.pos, tmp.q, tmp.s)
      L.setMatrixAt(i, tmp.m)
      // The page starts as the leaf's own outline (its long side along the
      // leaf, turned a quarter) and widens into a sheet as it cools to paper.
      const open = smooth(m, 0.05, 1)
      const full = i === 0 ? 0.3 + smooth(x, 0.7, 0.92) * 0.32 : 0.26
      const pw = THREE.MathUtils.lerp(leafSize * 0.3, full, open)
      const ph = THREE.MathUtils.lerp(leafSize / 1.36, full, open)
      tmp.turn.setFromAxisAngle(tmp.z, (Math.PI / 2) * (1 - open))
      tmp.q.multiply(tmp.turn)
      const show = smooth(m, 0.0, 0.12)
      tmp.s.set(pw * show, ph * show, full)
      tmp.m.compose(tmp.pos, tmp.q, tmp.s)
      P.setMatrixAt(i, tmp.m)
      tmp.col.copy(tmp.goldCol).lerp(tmp.paperCol, smooth(m, 0.25, 0.9))
      P.setColorAt(i, tmp.col)
    }
    L.instanceMatrix.needsUpdate = true
    P.instanceMatrix.needsUpdate = true
    if (P.instanceColor) P.instanceColor.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={leaves} args={[leafGeo, gold, LAUREL_LEAVES]} frustumCulled={false} />
      <instancedMesh ref={pages} args={[pageGeo, paper, LAUREL_LEAVES]} frustumCulled={false} />
      <mesh ref={stems} geometry={stemGeo} material={stemMat} matrixAutoUpdate={false} frustumCulled={false} />
    </>
  )
}

export default function WorkToNotesScene({ progress, projects, active, lowPower }: { progress: MotionValue<number>; projects: Project[]; active: boolean; lowPower: boolean }) {
  const end = useMotionValue(1) // the climb, held at its last frame
  return (
    <WorkClimb progress={end} projects={projects} active={active} lowPower={lowPower} hideLaurel>
      <LeafStorm p={progress} n={projects.length} />
    </WorkClimb>
  )
}
