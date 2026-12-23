// Sound engine. Off until the visitor turns it on; remembers the choice; pauses when the tab is hidden.
// Files come from portfolio.audio and load only after sound is turned on. A null slot falls back
// to a sound generated in code (ambient drone) or to silence.
// Mix: ambient quietest, engine low, impacts brief. Levels below are set from measured loudness of each file
// (loudest 400 ms, in dB) so every effect lands near the same target; a gentle limiter catches peaks.
import { portfolio } from '../content/portfolio.ts'
import { ROOT } from '../route.ts'

type Slot = keyof typeof portfolio.audio

let ctx: AudioContext | null = null
let master: GainNode | null = null
let limiter: DynamicsCompressorNode | null = null
let on = false
let vol = 0.6
const buffers = new Map<Slot, AudioBuffer>()
const loading = new Map<Slot, Promise<AudioBuffer | null>>()

// One pentatonic scale for every generated note, so any combination sounds pleasant.
export const SCALE = [220, 246.94, 277.18, 329.63, 369.99, 440, 493.88, 554.37, 659.25, 739.99]

function ensure() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -20
    limiter.knee.value = 12
    limiter.ratio.value = 3
    limiter.attack.value = 0.01
    limiter.release.value = 0.3
    master.connect(limiter).connect(ctx.destination)
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return
      if (document.hidden) ctx.suspend()
      else if (on) ctx.resume()
    })
  }
  return ctx
}

function load(slot: Slot): Promise<AudioBuffer | null> {
  const path = portfolio.audio[slot]
  if (!path || !ctx) return Promise.resolve(null)
  const have = buffers.get(slot)
  if (have) return Promise.resolve(have)
  let p = loading.get(slot)
  if (!p) {
    const c = ctx
    p = fetch(ROOT + path)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
      .then((b) => c.decodeAudioData(b))
      .then((buf) => {
        buffers.set(slot, buf)
        return buf
      })
      .catch(() => null)
    loading.set(slot, p)
  }
  return p
}

/* ---------- beds: ambient (generated or file) and the black hole, crossfaded by scene ---------- */

interface Bed {
  gain: GainNode
  stop: () => void
}
let ambient: Bed | null = null
let blackHole: Bed | null = null
let engine: { gain: GainNode; src: AudioBufferSourceNode } | null = null
let scene = ''

/** Generated background: a low, slowly breathing chord and a soft wash of filtered noise ("space air"). */
export function droneBed(c: BaseAudioContext, out: AudioNode): Bed {
  const g = c.createGain()
  g.gain.value = 0
  const filter = c.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 420
  filter.Q.value = 0.4
  filter.connect(g).connect(out)
  // Noise wash: brown-ish noise through a band filter whose center drifts very slowly.
  const len = c.sampleRate * 6
  const nb = c.createBuffer(1, len, c.sampleRate)
  const d = nb.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.2
  }
  // Fade the loop seam so it does not click.
  for (let i = 0; i < 2048; i++) {
    const k = i / 2048
    d[i] *= k
    d[len - 1 - i] *= k
  }
  const noise = c.createBufferSource()
  noise.buffer = nb
  noise.loop = true
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 380
  band.Q.value = 0.7
  const sweep = c.createOscillator()
  sweep.frequency.value = 0.021
  const sweepAmt = c.createGain()
  sweepAmt.gain.value = 160
  sweep.connect(sweepAmt).connect(band.frequency)
  const ng = c.createGain()
  ng.gain.value = 0.35
  noise.connect(band).connect(ng).connect(g)
  noise.start()
  sweep.start()
  const oscs = [55, 82.41, 110.3, 164.8].map((f, i) => {
    const o = c.createOscillator()
    o.type = i % 2 ? 'triangle' : 'sine'
    o.frequency.value = f
    o.detune.value = (i - 1.5) * 4
    const og = c.createGain()
    og.gain.value = [0.5, 0.25, 0.18, 0.08][i]
    const lfo = c.createOscillator()
    lfo.frequency.value = 0.03 + i * 0.017
    const lg = c.createGain()
    lg.gain.value = og.gain.value * 0.5
    lfo.connect(lg).connect(og.gain)
    o.connect(og).connect(filter)
    o.start()
    lfo.start()
    return [o, lfo]
  })
  return {
    gain: g,
    stop: () => {
      oscs.flat().forEach((o) => o.stop())
      noise.stop()
      sweep.stop()
    },
  }
}

function bufferBed(c: AudioContext, out: AudioNode, buf: AudioBuffer): Bed {
  const g = c.createGain()
  g.gain.value = 0
  const src = c.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.connect(g).connect(out)
  src.start()
  return { gain: g, stop: () => src.stop() }
}

// Beds: the ambient is the quietest layer (about -32 dB RMS); the black hole replaces it in Contact.
const AMBIENT_LEVEL = 0.045
const BLACK_HOLE_LEVEL = 0.38

function applyBeds() {
  if (!ctx) return
  const t = ctx.currentTime
  const inContact = scene === 'contact'
  ambient?.gain.gain.setTargetAtTime(inContact ? AMBIENT_LEVEL * 0.25 : AMBIENT_LEVEL, t, 1.5)
  if (inContact && !blackHole && master) {
    load('blackHole').then((buf) => {
      if (!buf || !ctx || !master || blackHole) return
      blackHole = bufferBed(ctx, master, buf)
      applyBeds()
    })
  }
  blackHole?.gain.gain.setTargetAtTime(inContact ? BLACK_HOLE_LEVEL : 0, t, 1.5)
}

/** Called by the world whenever the scene changes, to fade between scene beds. */
export function setAudioScene(s: string) {
  scene = s
  if (on) applyBeds()
}

export function setVolume(v: number) {
  vol = v
  if (ctx && master && on) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.3)
}

export function setSound(enabled: boolean) {
  on = enabled
  if (!enabled) {
    if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.4)
    return
  }
  const c = ensure()
  c.resume()
  if (!ambient && master) {
    if (portfolio.audio.ambient) {
      const m = master
      load('ambient').then((buf) => {
        if (ambient || !ctx) return
        ambient = buf ? bufferBed(ctx, m, buf) : droneBed(ctx, m)
        applyBeds()
      })
    } else {
      ambient = droneBed(c, master)
    }
  }
  ;(['ui', 'scan', 'door', 'impact', 'engine'] as Slot[]).forEach(load)
  master!.gain.setTargetAtTime(vol, c.currentTime, 1.2)
  applyBeds()
}

const lastPlay = new Map<Slot, number>()
function play(slot: Slot, level: number, rate = 1) {
  if (!on || !ctx || !master) return
  const buf = buffers.get(slot)
  if (!buf) return
  // The same sound never stacks up when things happen quickly.
  const now = ctx.currentTime
  if (now - (lastPlay.get(slot) ?? -1) < 0.08) return
  lastPlay.set(slot, now)
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = rate
  const g = ctx.createGain()
  g.gain.value = level
  src.connect(g).connect(master)
  src.start()
}

// Effects land near -30 dB (impact a little above, since it is rare and brief).
/** Soft click for interface actions. */
export const uiTick = () => play('ui', 0.24)
/** A panel opening. */
export const scanSound = () => play('scan', 0.078)
/** Docking at a destination. */
export const doorSound = () => play('door', 0.31)
/** Meteor or résumé impact: brief and not loud. */
export const impactSound = () => play('impact', 0.21, 0.85)

/** Engine hum follows thrust (0..1). Called every frame by the ship. */
export function setEngine(thrust: number) {
  if (!on || !ctx || !master) return
  if (!engine) {
    const buf = buffers.get('engine')
    if (!buf) return
    const g = ctx.createGain()
    g.gain.value = 0
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.connect(g).connect(master)
    src.start()
    engine = { gain: g, src }
  }
  // About -40 dB idle to -32 dB at full thrust.
  engine.gain.gain.setTargetAtTime(0.023 + thrust * 0.035, ctx.currentTime, 0.25)
  engine.src.playbackRate.setTargetAtTime(0.85 + thrust * 0.35, ctx.currentTime, 0.4)
}

/** A note from the shared scale, for the skill stars. */
export function note(index: number) {
  if (!on || !ctx || !master) return
  const f = SCALE[((index % SCALE.length) + SCALE.length) % SCALE.length]
  const t = ctx.currentTime
  const o = ctx.createOscillator()
  const o2 = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'sine'
  o2.type = 'sine'
  o.frequency.value = f
  o2.frequency.value = f * 2
  const g2 = ctx.createGain()
  g2.gain.value = 0.15
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.055, t + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
  o.connect(g)
  o2.connect(g2).connect(g)
  g.connect(master)
  o.start()
  o2.start()
  o.stop(t + 1.7)
  o2.stop(t + 1.7)
}
