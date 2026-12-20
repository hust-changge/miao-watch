'use strict'
// Original score and effects for the harbor. All waveforms are synthesized here.
// The only build dependency is an MP3 encoder. No samples or network assets.
const path = require('node:path'),
  fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const dir = path.join(__dirname, '../../喵王别眨眼/sound')
const sr = 32000,
  PI = Math.PI,
  T = 2 * PI,
  sin = Math.sin,
  exp = Math.exp
let rnd = 127356
function noise() {
  rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0
  return rnd / 2147483648 - 1
}
const freq = (n) => 440 * 2 ** ((n - 69) / 12)
const sec = (n) => Math.round(sr * n)
class Track {
  constructor(len, loop = false) {
    this.b = new Float32Array(sec(len))
    this.loop = loop
  }
  add(at, d, gen) {
    const k = sec(at),
      n = sec(d)
    for (let i = 0; i < n; i++) {
      let p = i + k
      if (this.loop) p = (p + this.b.length) % this.b.length
      if (p < 0 || p >= this.b.length) continue
      this.b[p] += gen(i / sr, i / n, i)
    }
  }
  note(at, midi, d, g, voice = 'pluck') {
    const hz = freq(midi),
      w = T * hz
    const onset = voice === 'pipe' ? 0.029 : 0.004
    this.add(at, d, (t, u) => {
      const v = w * t
      let tone = 0
      if (voice === 'pluck')
        tone =
          (sin(v) +
            0.32 * sin(v * 2.003) +
            0.175 * exp(-u * 6) * sin(v * 3.01) +
            0.08 * exp(-u * 12) * sin(v * 5.03)) *
          exp(-u * 4.1)
      if (voice === 'bass') tone = (sin(v) + 0.375 * sin(v * 2) + 0.125 * sin(3 * v)) * exp(-u * 3.4)
      if (voice === 'bell')
        tone =
          sin(v) * exp(-u * 4.75) + 0.34 * exp(-u * 6) * sin(v * 2.011) + 0.17 * exp(-u * 14) * sin(v * 3.96)
      if (voice === 'pipe') {
        const phase = v + 0.13 * sin(32 * t)
        tone =
          (0.79 * sin(phase) + 0.24 * sin(phase * 2) + 0.115 * sin(phase * 3) + 0.02 * noise()) * (1 - 0.45 * u)
      }
      return tone * g * Math.min(1, t / onset, (1 - u) * 13)
    })
  }
  chord(at, notes, length, vol, voice = 'pluck') {
    notes.forEach((n, k) => this.note(at + 0.009 * k, n, length, vol / (1 + k * 0.12), voice))
  }
  glide(at, f0, f1, d, g, curve = 1, decay = 4, fm = 0.12) {
    let phase = 0
    this.add(at, d, (t, u) => {
      phase += (T * (f0 + (f1 - f0) * u ** curve)) / sr
      return (
        g *
        exp(-u * decay) *
        Math.min(1, t / 0.004, (1 - u) * 15) *
        (sin(phase + fm * sin(phase * 2)) + fm * 0.5 * sin(phase * 2))
      )
    })
  }
  air(at, d, g, low = 1, high = 0.1, decay = 5) {
    let a = 0,
      b = 0
    this.add(at, d, (t, u) => {
      const n = noise()
      a += low * (n - a)
      b += high * (a - b)
      return (a - b) * g * exp(-u * decay) * Math.min(1, t / 0.004, (1 - u) * 16)
    })
  }
  chirp(at, g) {
    let p = 0
    this.add(at, 0.39, (t, u) => {
      const hz = 500 + 260 * sin(PI * u ** 0.72) - 117 * u
      p += (T * hz) / sr
      return (
        (sin(p + 0.52 * sin(2 * p)) + 0.32 * sin(p * 2.01) + 0.26 * sin(p * 3)) * g * Math.sin(u * PI) ** 0.75
      )
    })
  }
  echo(seconds, gain) {
    const n = sec(seconds),
      d = this.b
    for (let i = n; i < d.length; i++) d[i] += d[i - n] * gain
  }
  write(Encoder, name, gain = 0.72, bitrate = 64) {
    const enc = new Encoder(1, sr, bitrate),
      blocks = []
    const a = this.b,
      raw = new Int16Array(a.length)
    let max = 0
    for (let i = 0; i < a.length; i++) {
      const value = Math.tanh(a[i] * gain)
      const fade = this.loop ? 1 : Math.min(1, (a.length - i) / 230)
      raw[i] = Math.floor(31500 * value * fade)
      max = Math.max(max, Math.abs(value))
    }
    for (let i = 0; i < raw.length; i += 1152)
      blocks.push(Buffer.from(enc.encodeBuffer(raw.subarray(i, i + 1152))))
    blocks.push(Buffer.from(enc.flush()))
    fs.writeFileSync(path.join(dir, name + '.mp3'), Buffer.concat(blocks))
    console.log(name, Math.ceil(Buffer.concat(blocks).length / 1024) + 'K', max.toFixed(2))
  }
}

function score(Encoder, battle) {
  const beat = 60 / (battle ? 126 : 98)
  const measures = battle ? 24 : 12
  const a = new Track(measures * 4 * beat, true)
  // Melody is in G major with a short relative minor reply. Each slot is an eighth.
  const bars = [
    [71, 74, 76, 0, 74, 71, 69, 0],
    [67, 0, 71, 74, 76, 0, 79, 0],
    [78, 0, 76, 74, 71, 0, 69, 71],
    [74, 0, 0, 0, 69, 0, 66, 0],
    [67, 71, 74, 0, 79, 0, 78, 0],
    [76, 0, 74, 72, 71, 69, 67, 0],
    [69, 0, 72, 0, 76, 74, 72, 69],
    [74, 0, 0, 0, 0, 0, 71, 69],
    [71, 0, 74, 76, 79, 0, 83, 0],
    [81, 0, 79, 76, 74, 0, 0, 0],
    [76, 0, 71, 0, 72, 0, 74, 76],
    [74, 0, 0, 0, 0, 0, 69, 0],
    [76, 0, 74, 71, 67, 71, 74, 0],
    [72, 0, 76, 79, 81, 0, 79, 76],
    [74, 0, 71, 69, 67, 0, 69, 71],
    [69, 0, 0, 0, 66, 0, 69, 0],
    [71, 0, 67, 71, 76, 0, 79, 0],
    [78, 0, 74, 71, 69, 0, 71, 74],
    [76, 0, 72, 0, 67, 0, 72, 76],
    [74, 0, 0, 0, 0, 0, 71, 69],
    [67, 0, 71, 74, 79, 0, 0, 78],
    [76, 0, 74, 72, 71, 0, 69, 67],
    [69, 0, 72, 0, 76, 0, 74, 72],
    [74, 0, 69, 0, 66, 0, 67, 69]
  ]
  const chords = {
    G: [43, 55, 59, 62, 67],
    Em: [40, 55, 59, 64, 67],
    C: [36, 55, 60, 64, 67],
    D: [38, 54, 57, 62, 66],
    Am: [45, 57, 60, 64, 69],
    Bm: [47, 54, 59, 62, 66]
  }
  const changes = [
    'G',
    'C',
    'Em',
    'D',
    'G',
    'C',
    'Am',
    'D',
    'G',
    'Em',
    'C',
    'D',
    'Em',
    'C',
    'G',
    'D',
    'Em',
    'Bm',
    'C',
    'D',
    'G',
    'C',
    'Am',
    'D'
  ]
  for (let bar = 0; bar < measures; bar++) {
    const off = bar * 4 * beat,
      chord = chords[changes[bar]]
    const lead = bars[bar]
    for (let j = 0; j < 8; j++) {
      const at = off + beat * (j * 0.5 + (j % 2 ? 0.048 : 0))
      const n = lead[j]
      if (n) {
        const length = (lead[j + 1] ? 0.53 : 1.04) * beat
        a.note(at, n, length * 1.26, 0.161, 'bell')
        a.note(at + 0.004, n - 12, length, 0.116, 'pluck')
        if ((bar >= 8 && bar < 16) || (!battle && bar % 4 === 1)) a.note(at, n, length * 0.91, 0.071, 'pipe')
        a.note(at + beat * 0.78, n, length, 0.032, 'bell')
      }
      if (j === 0 || j === 4)
        a.note(at, chord[0] + (j === 4 ? 7 : 0), beat * (battle ? 1.08 : 1.62), 0.245, 'bass')
      if (j === 2 || j === 6) a.chord(at, chord.slice(1, 4), beat * 0.59, 0.077)
      if (j === 3 || j === 7) a.note(at, chord[j === 3 ? 3 : 4], beat * 0.96, 0.052, 'pluck')
      if (battle) {
        if (j === 0 || j === 4 || (j === 7 && bar % 2)) a.glide(at, 161, 49, 0.21, 0.22, 0.24, 5)
        if (j === 2 || j === 6) {
          a.air(at, 0.14, 0.108, 0.5, 0.032)
          a.glide(at, 233, 128, 0.12, 0.082, 0.76)
        }
        a.air(at, 0.055, 0.035 + Math.abs(noise()) * 0.015, 0.99, 0.67, 4)
      } else if (j === 2 || j === 6) a.air(at, 0.076, 0.047, 0.66, 0.17)
    }
    if (bar % 4 === 3) a.note(off + 3.47 * beat, 86, beat * 0.76, 0.053, 'bell')
  }
  a.echo(0.114, 0.104)
  a.write(Encoder, battle ? 'battle' : 'home', 0.84, 64)
}
async function main() {
  fs.mkdirSync(dir, { recursive: true })
  const { Mp3Encoder } = await import(
    pathToFileURL(require.resolve('@breezystack/lamejs').replace('lamejs.iife.js', 'lamejs.js')).href
  )
  score(Mp3Encoder, false)
  score(Mp3Encoder, true)
  const fx = (name, time, make, g = 0.8) => {
    const a = new Track(time)
    make(a)
    a.write(Mp3Encoder, name, g, 64)
  }
  const arp = (a, notes, step, d = 0.49, v = 0.27) => notes.forEach((n, i) => a.note(i * step, n, d, v, 'bell'))
  fx('tap', 0.13, (a) => {
    a.glide(0, 620, 990, 0.107, 0.28, 0.75, 4)
    a.note(0.018, 88, 0.095, 0.13, 'bell')
  })
  fx('wrong', 0.24, (a) => {
    a.glide(0, 312, 189, 0.15, 0.27)
    a.glide(0.08, 235, 139, 0.15, 0.25)
  })
  fx('catch', 0.34, (a) => {
    a.glide(0.01, 475, 914, 0.12, 0.28, 1.7)
    a.glide(0.085, 788, 1483, 0.21, 0.215, 0.88)
    a.air(0.02, 0.095, 0.22, 0.28, 0.05)
  })
  fx('start', 0.76, (a) => {
    arp(a, [67, 71, 74, 79], 0.064, 0.47)
    a.chirp(0.24, 0.26)
    a.echo(0.067, 0.1)
  })
  fx('hire', 0.47, (a) => {
    arp(a, [72, 79, 84], 0.061, 0.28, 0.23)
    a.chirp(0.045, 0.133)
  })
  fx('koi', 0.97, (a) => {
    a.air(0.0, 0.72, 0.44, 0.19, 0.021, 2.8)
    arp(a, [67, 71, 74, 79, 83, 86], 0.071, 0.51, 0.22)
    a.echo(0.102, 0.17)
  })
  fx('cannon', 0.39, (a) => {
    a.glide(0, 178, 39, 0.35, 0.64, 0.22, 5, 0.34)
    a.air(0, 0.26, 0.81, 0.57, 0.03)
    a.air(0.044, 0.29, 0.21, 0.25, 0.018)
  })
  fx('arrow', 0.22, (a) => {
    a.air(0, 0.14, 0.165, 0.82, 0.41)
    a.glide(0.011, 930, 410, 0.125, 0.075)
  })
  fx('volley', 0.39, (a) => {
    for (let i = 0; i < 4; i++) {
      a.air(0.044 * i, 0.15, 0.26, 0.73, 0.3)
      a.glide(0.04 * i, 872 - i * 59, 414, 0.16, 0.107)
    }
  })
  fx('boom', 0.51, (a) => {
    a.air(0, 0.46, 0.94, 0.34, 0.02)
    a.glide(0.002, 118, 33, 0.47, 0.53, 0.34, 4, 0.33)
    a.air(0.056, 0.39, 0.39, 0.12, 0.02)
  })
  fx('sink', 0.32, (a) => {
    a.air(0.006, 0.26, 0.27, 0.39, 0.075)
    a.glide(0.03, 180, 382, 0.15, 0.186, 1.7)
    a.glide(0.102, 313, 628, 0.18, 0.125, 1.6)
  })
  fx('hurt', 0.49, (a) => {
    a.air(0.003, 0.39, 0.51, 0.57, 0.06)
    a.glide(0, 239, 49, 0.45, 0.43, 0.37, 3, 0.58)
    a.note(0.065, 48, 0.34, 0.21, 'bass')
  })
  fx('heal', 0.4, (a) => arp(a, [71, 74, 79], 0.07, 0.23, 0.19))
  fx('loot', 0.54, (a) => arp(a, [76, 79, 83, 88], 0.056, 0.31, 0.23))
  fx('warn', 0.42, (a) => {
    a.glide(0.004, 410, 311, 0.153, 0.19, 0.7)
    a.glide(0.14, 499, 350, 0.18, 0.22, 0.79)
  })
  fx('clear', 0.81, (a) => {
    arp(a, [74, 79, 78, 81, 83], 0.091, 0.41, 0.24)
    a.chord(0.36, [59, 62, 67], 0.43, 0.14)
  })
  fx('deal', 0.44, (a) => {
    for (let i = 0; i < 3; i++) {
      a.air(0.085 * i, 0.135, 0.25, 0.79, 0.21)
      a.note(0.08 * i, 72 + i * 3, 0.19, 0.22)
    }
  })
  fx('won', 2.12, (a) => {
    arp(a, [67, 71, 74, 79, 74, 79, 83, 86], 0.124, 0.74, 0.31)
    a.chord(0.88, [55, 62, 67, 71], 1.1, 0.24)
    a.chirp(1.26, 0.19)
    a.echo(0.21, 0.16)
  })
  fx('lost', 1.31, (a) => {
    arp(a, [74, 71, 69, 66, 64], 0.162, 0.53, 0.22)
    a.glide(0.61, 360, 184, 0.57, 0.19, 0.71, 1.6)
  })
}
main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
