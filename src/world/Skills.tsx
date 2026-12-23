// Skills constellation. Each skill is a star of the same size; lines join skills in the same group.
// Selecting a skill lights paths to the work the file's connections list links it to, and brightens
// related skills. Skills with no connection are never linked to anything.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { isTap } from './input.ts'
import { create } from 'zustand'
import { portfolio, type ProofId } from '../content/portfolio.ts'
import { PROOF_IDS, PROOF_LABEL, proofsFor, relatedSkills } from '../content/derived.ts'
import { useStore } from '../store.ts'
import { clock, SKILLS_CENTER, SKILLS_QUAT } from './layout.ts'
import { glowTexture } from './shaders.ts'
import { note } from './audio.ts'

export const PROOFS: { id: ProofId; label: string }[] = PROOF_IDS.map((id) => ({ id, label: PROOF_LABEL[id] }))

export const ALL_SKILLS = portfolio.skills.flatMap((g) => g.items.map((name) => ({ name, group: g.group })))
export { proofsFor }

export const useSkills = create<{ selected: string | null; select: (s: string | null) => void }>((set) => ({
  selected: null,
  select: (s) => {
    if (s) note(ALL_SKILLS.findIndex((x) => x.name === s))
    set({ selected: s })
  },
}))

/**
 * Local (constellation-plane) positions, deterministic. Groups stand in columns, each under its name,
 * with the work the skills link to in a band across the middle. About 2.4 px per unit at 900 px tall:
 * a row is 8.6 units (about 19 px), a column 73 units (about 165 px), so labels sit beside their stars without touching.
 */
function layoutStars() {
  let seed = 3
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const ROW = 8.6, COL = 73, HEAD = 10, GAP = 6
  const G = portfolio.skills
  // Four columns above the band and four below; the last column holds the two short groups.
  const top = [[0], [2], [3], [4]]
  const bottom = [[1], [5], [6], [7, 8]]
  const used = new Set([...top.flat(), ...bottom.flat()])
  G.forEach((_, gi) => !used.has(gi) && bottom[bottom.length - 1].push(gi)) // a new group never goes missing
  const skills = new Map<string, THREE.Vector3>()
  const groups = new Map<string, THREE.Vector3>()
  const height = (col: number[]) => col.reduce((h, gi, n) => h + HEAD + G[gi].items.length * ROW + (n ? GAP : 0), 0)
  const topH = Math.max(...top.map(height))
  const bottomH = Math.max(...bottom.map(height))
  const BAND = 44
  const total = topH + BAND + bottomH
  const place = (cols: number[][], y0: number) =>
    cols.forEach((col, ci) => {
      const x = (ci - (cols.length - 1) / 2) * COL - COL * 0.42
      let y = y0
      col.forEach((gi, n) => {
        if (n) y -= GAP
        groups.set(G[gi].group, new THREE.Vector3(x, y, 0))
        y -= HEAD
        for (const name of G[gi].items) {
          skills.set(name, new THREE.Vector3(x + (rnd() - 0.5) * 3, y - ROW / 2, 0))
          y -= ROW
        }
      })
    })
  place(top, total / 2)
  place(bottom, total / 2 - topH - BAND)
  const proofs = new Map<ProofId, THREE.Vector3>()
  const bandY = total / 2 - topH - BAND / 2
  PROOFS.forEach((p, i) => {
    const row = Math.floor(i / 3), col = i % 3
    proofs.set(p.id, new THREE.Vector3((col - 1) * COL * 1.35, bandY + (0.5 - row) * 14, 6))
  })
  return { skills, proofs, groups }
}
export const STAR_LAYOUT = layoutStars()
/** Extent of the field in local units, and the widest name in px at full size (names run right of their star). */
export const FIELD = (() => {
  const pts = [...STAR_LAYOUT.skills.values(), ...STAR_LAYOUT.groups.values(), ...STAR_LAYOUT.proofs.values()]
  return {
    minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)) - 5, maxY: Math.max(...pts.map((p) => p.y)) + 5,
    labelPx: 175,
  }
})()

/** World positions, updated each frame for labels. */
export const skillWorld = new Map<string, THREE.Vector3>()

export default function Skills() {
  const scene = useStore((s) => s.scene)
  const selected = useSkills((s) => s.selected)
  const select = useSkills((s) => s.select)
  const glow = useMemo(glowTexture, [])
  const group = useRef<THREE.Group>(null)

  // Lines inside each group: a chain through its stars.
  const groupLines = useMemo(() => {
    const pts: number[] = []
    for (const g of portfolio.skills)
      for (let i = 0; i < g.items.length - 1; i++) {
        const a = STAR_LAYOUT.skills.get(g.items[i])!
        const b = STAR_LAYOUT.skills.get(g.items[i + 1])!
        pts.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return geo
  }, [])
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: new THREE.Color(0.35, 0.55, 0.75), transparent: true, opacity: 0.28 }), [])

  // Proof path for the selected skill, drawn as a dashed line that flows toward the proof.
  const proofGeo = useMemo(() => new THREE.BufferGeometry(), [])
  const proofMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: `attribute float aU; varying float vU; void main(){ vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uTime; varying float vU;
          void main(){ float d = 0.55 + 0.45 * smoothstep(0.3, 0.7, fract(vU * 6.0 - uTime * 1.2)); gl_FragColor = vec4(vec3(0.56, 0.82, 1.0) * 1.3 * d, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  useEffect(() => {
    const pts: number[] = []
    const us: number[] = []
    if (selected) {
      const a = STAR_LAYOUT.skills.get(selected)
      for (const id of proofsFor(selected)) {
        const b = STAR_LAYOUT.proofs.get(id)
        if (!a || !b) continue
        pts.push(a.x, a.y, a.z, b.x, b.y, b.z)
        us.push(0, a.distanceTo(b) / 40)
      }
    }
    proofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    proofGeo.setAttribute('aU', new THREE.Float32BufferAttribute(us, 1))
    proofGeo.computeBoundingSphere()
  }, [selected, proofGeo])
  useEffect(() => () => [glow, groupLines, lineMat, proofGeo, proofMat].forEach((x) => x.dispose()), [glow, groupLines, lineMat, proofGeo, proofMat])

  const sprites = useRef(new Map<string, THREE.Sprite>())
  const v = new THREE.Vector3()
  const target = useMemo(() => new THREE.Quaternion(), [])
  const sway = useMemo(() => new THREE.Quaternion(), [])
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), [])
  useFrame(({ camera }, dt) => {
    const t = clock.t
    proofMat.uniforms.uTime.value = t
    if (group.current) {
      // At Skills the constellation turns to face the visitor, so its columns read upright; elsewhere it keeps its place.
      target.copy(useStore.getState().scene === 'skills' ? camera.quaternion : SKILLS_QUAT)
      target.multiply(sway.setFromAxisAngle(zAxis, Math.sin(t * 0.05) * 0.012))
      group.current.quaternion.slerp(target, 1 - Math.exp(-Math.min(dt, 0.1) * 2.5))
      group.current.updateMatrixWorld()
      for (const [name, p] of STAR_LAYOUT.skills) {
        let w = skillWorld.get(name)
        if (!w) skillWorld.set(name, (w = new THREE.Vector3()))
        w.copy(p).applyMatrix4(group.current.matrixWorld)
      }
      for (const [g, p] of STAR_LAYOUT.groups) {
        let w = skillWorld.get('group:' + g)
        if (!w) skillWorld.set('group:' + g, (w = new THREE.Vector3()))
        w.copy(p).applyMatrix4(group.current.matrixWorld)
      }
      for (const [id, p] of STAR_LAYOUT.proofs) {
        let w = skillWorld.get('proof:' + id)
        if (!w) skillWorld.set('proof:' + id, (w = new THREE.Vector3()))
        w.copy(p).applyMatrix4(group.current.matrixWorld)
      }
    }
    const lit = selected ? new Set(proofsFor(selected)) : null
    const near = selected ? new Set(relatedSkills(selected)) : null
    sprites.current.forEach((s, key) => {
      const isProof = key.startsWith('proof:')
      const name = isProof ? key.slice(6) : key
      let size: number
      if (isProof) size = lit?.has(name as ProofId) ? 9 : 6
      else {
        size = name === selected ? 8 : near?.has(name) ? 5.4 : 4.2
      }
      // slow twinkle
      size *= 1 + 0.08 * Math.sin(t * 1.3 + name.length * 1.7)
      s.scale.setScalar(size)
      v.set(0, 0, 0)
    })
  })

  return (
    <group ref={group} position={SKILLS_CENTER} quaternion={useMemo(() => SKILLS_QUAT.clone(), [])}>
      <lineSegments geometry={groupLines} material={lineMat} />
      {selected && <lineSegments geometry={proofGeo} material={proofMat} />}
      {ALL_SKILLS.map(({ name }) => {
        const p = STAR_LAYOUT.skills.get(name)!
        const color: [number, number, number] = name === selected ? [0.8, 1.15, 1.6] : [1.05, 1.07, 1.12]
        return (
          <sprite
            key={name}
            position={p}
            ref={(s) => {
              if (s) sprites.current.set(name, s)
              else sprites.current.delete(name)
            }}
            onClick={(e) => {
              if (scene !== 'skills' || !isTap(e)) return
              e.stopPropagation()
              select(name === selected ? null : name)
            }}
          >
            <spriteMaterial map={glow} color={color} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
          </sprite>
        )
      })}
      {PROOFS.map(({ id }) => (
        <sprite
          key={id}
          position={STAR_LAYOUT.proofs.get(id)!}
          ref={(s) => {
            if (s) sprites.current.set('proof:' + id, s)
            else sprites.current.delete('proof:' + id)
          }}
        >
          <spriteMaterial map={glow} color={[1.6, 1.2, 0.7]} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
        </sprite>
      ))}
    </group>
  )
}
