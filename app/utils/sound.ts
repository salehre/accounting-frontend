import { bind, play, setEnabled, setTheme, setVolume, unlock, type PlayOptions, type SoundName } from 'cuelume'

/**
 * The sounds of the app: soft office sounds (paper, stamp, pen-like clicks) so the app feels like a desk with
 * documents on it. Cuelume plays the interface cues (buttons, dialogs, results); the paper and the stamp are
 * synthesized here with Web Audio, so there are no sound files.
 *
 * Use:  cue('success')   paperFlip()   stampSound()   and  setSoundOn(false)  for the switch in the header.
 */

const KEY = 'sound'
const VOLUME = 0.7

/** true while sound is on (the switch in the header) */
export const soundOn = ref(true)

function saved(): boolean {
    try { return localStorage.getItem(KEY) !== '0' } catch { return true }
}

/** Once, when the app starts (plugins/sound.client.ts) */
export function initSound() {
    soundOn.value = saved()
    setEnabled(soundOn.value)
    setVolume(VOLUME)
    setTheme('default') // warm: glass, wood, air and soft mallets
    bind() // everything marked data-cuelume-* (the buttons)
}

/** The switch in the header. Must run inside the click, because browsers start audio only from a gesture. */
export async function setSoundOn(on: boolean) {
    soundOn.value = on
    try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* private window: the choice lasts until the page closes */ }
    setEnabled(on)
    if (on) {
        await unlock()
        await resumePaperAudio()
        play('success', { emphasis: 'subtle' })
    }
}

/** The first click or key press of a visit: from now on the browser lets sounds play */
export function startAudio() {
    void unlock()
    void resumePaperAudio()
}

/** An interface cue (see the list in the cuelume docs): cue('success'), cue('error', { emphasis: 'subtle' }) */
export function cue(name: SoundName, options?: PlayOptions) {
    if (soundOn.value) play(name, options)
}

// ---------------------------------------------------------------- paper and stamp (own synthesis)

let ctx: AudioContext | null = null
let master: GainNode | null = null

function audio(): { ctx: AudioContext, out: AudioNode } | null {
    if (!soundOn.value || typeof window === 'undefined') return null
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!ctx) {
        ctx = new AC()
        master = ctx.createGain()
        master.gain.value = VOLUME
        const limiter = ctx.createDynamicsCompressor() // overlapping sounds never clip
        master.connect(limiter).connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume() // a browser that still blocks audio simply stays silent
    return { ctx, out: master! }
}

async function resumePaperAudio() {
    const a = audio()
    if (a && a.ctx.state === 'suspended') await a.ctx.resume().catch(() => {})
}

function noise(c: BaseAudioContext, seconds: number): AudioBufferSourceNode {
    const buffer = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * seconds)), c.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = c.createBufferSource()
    src.buffer = buffer
    return src
}

/** One page turning: a soft airy swish with a handful of tiny crackles, about a fifth of a second. */
export function buildPaper(c: BaseAudioContext, out: AudioNode, t0: number, gain = 1) {
    // the swish: filtered noise whose band glides upward while it swells and fades
    const swish = noise(c, 0.3)
    const band = c.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 0.9
    band.frequency.setValueAtTime(1500, t0)
    band.frequency.exponentialRampToValueAtTime(4800, t0 + 0.2)
    const env = c.createGain()
    env.gain.setValueAtTime(0.0001, t0)
    env.gain.exponentialRampToValueAtTime(0.16 * gain, t0 + 0.05)
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24)
    swish.connect(band).connect(env).connect(out)
    swish.start(t0)
    swish.stop(t0 + 0.3)

    // the crackle: short grains of bright noise at random moments, each a little different
    for (let i = 0; i < 9; i++) {
        const at = t0 + 0.01 + Math.random() * 0.16
        const len = 0.006 + Math.random() * 0.012
        const grain = noise(c, len + 0.01)
        const hp = c.createBiquadFilter()
        hp.type = 'bandpass'
        hp.frequency.value = 2500 + Math.random() * 4500
        hp.Q.value = 1.2
        const g = c.createGain()
        const peak = (0.05 + Math.random() * 0.13) * gain
        g.gain.setValueAtTime(0.0001, at)
        g.gain.exponentialRampToValueAtTime(peak, at + 0.002)
        g.gain.exponentialRampToValueAtTime(0.0001, at + len)
        grain.connect(hp).connect(g).connect(out)
        grain.start(at)
        grain.stop(at + len + 0.01)
    }
}

/** A rubber stamp coming down on paper: a dull thud with a short slap. */
export function buildStamp(c: BaseAudioContext, out: AudioNode, t0: number, gain = 1) {
    const thud = c.createOscillator()
    thud.type = 'sine'
    thud.frequency.setValueAtTime(170, t0)
    thud.frequency.exponentialRampToValueAtTime(52, t0 + 0.14)
    const tg = c.createGain()
    tg.gain.setValueAtTime(0.0001, t0)
    tg.gain.exponentialRampToValueAtTime(0.55 * gain, t0 + 0.006)
    tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2)
    thud.connect(tg).connect(out)
    thud.start(t0)
    thud.stop(t0 + 0.22)

    const slap = noise(c, 0.08)
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1400
    const sg = c.createGain()
    sg.gain.setValueAtTime(0.0001, t0)
    sg.gain.exponentialRampToValueAtTime(0.3 * gain, t0 + 0.003)
    sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06)
    slap.connect(lp).connect(sg).connect(out)
    slap.start(t0)
    slap.stop(t0 + 0.08)
}

let lastPaper = 0

/** The sound of turning a page: used when the person goes to another page of the app */
export function paperFlip() {
    const now = performance.now()
    if (now - lastPaper < 250) return // fast clicks through the menu do not pile up
    lastPaper = now
    const a = audio()
    if (a) buildPaper(a.ctx, a.out, a.ctx.currentTime + 0.01, 1.8)
}

/** The sound of a document being stamped: used when an entry is finalized */
export function stampSound() {
    const a = audio()
    if (a) buildStamp(a.ctx, a.out, a.ctx.currentTime + 0.01)
}