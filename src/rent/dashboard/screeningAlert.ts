let audioCtx: AudioContext | null = null

function getAudioContext() {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return null
  if (!audioCtx) audioCtx = new AudioCtx()
  return audioCtx
}

/** Resume audio from a click/keypress so the later flag alert can play. */
export function unlockScreeningAudio() {
  try {
    const ctx = getAudioContext()
    if (ctx && ctx.state === 'suspended') void ctx.resume()
  } catch {
    // ignore
  }
}

let lastAlertKey = ''
let lastAlertAt = 0

/** Play the flag alert once per screening result, including React Strict Mode remounts. */
export function playScreeningFlagSoundOnce(key: string) {
  const now = Date.now()
  if (lastAlertKey === key && now - lastAlertAt < 1500) return
  lastAlertKey = key
  lastAlertAt = now
  playScreeningFlagSound()
}

/** Sharp repeating alert when screening returns a flagged history. */
export function playScreeningFlagSound() {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime
    const beep = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.09, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration)
    }
    beep(880, now, 0.14)
    beep(660, now + 0.16, 0.14)
    beep(880, now + 0.32, 0.18)
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([80, 40, 80, 40, 120])
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
}
