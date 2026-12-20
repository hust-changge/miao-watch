'use strict'
// Record excerpts from a complete game. Inputs are ordinary orders and choices,
// never edits to the health, money, wave timer or enemy data.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  cp = require('node:child_process')
const { once } = require('node:events')
const { Run } = require('../../喵王别眨眼/js/sim')
const Effects = require('../../喵王别眨眼/js/effects')
const { game } = require('../tests/pictures.cjs')
const { bot } = require('../tests/balance.cjs')
const { volume, delay } = require('../../喵王别眨眼/js/speaker')
const root = path.resolve(__dirname, '../..')
const ffmpeg = process.env.FFMPEG || 'ffmpeg'
const rate = 32000,
  fps = 30
const out = path.join(root, '喵王别眨眼-玩法演示.mp4')
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'miao-film-'))
const tmp = (file) => path.join(work, file)
async function record() {
  let seed = 513123
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const g = game(),
    frames = [],
    sfx = [],
    cues = {},
    taps = []
  g.resize(360, 720, 2, 0, 0)
  await g.load()
  const prev = {}
  let frame = 0
  g.host.sfx = (name) => {
    if (((frame - (prev[name] ?? -100)) / fps) * 1000 < (delay[name] || 85)) return
    prev[name] = frame
    sfx.push({ frame, name })
  }
  const press = (id) => {
    g.render()
    const btn = g.controls.find((x) => x.id === id)
    if (!btn) throw Error('Missing control ' + id)
    const x = btn.x * g.L.scale,
      y = btn.y * g.L.scale
    g.down(x, y)
    g.up(x, y)
    taps.push([frame, btn.x, btn.y])
  }
  let acted = 0,
    wonAt = -1
  const priorities = [
    'net',
    'fire',
    'bow',
    'ice',
    'blast',
    'fleet',
    'rain',
    'koi',
    'heal',
    'echo',
    'pierce',
    'lucky',
    'gift',
    'bait',
    'wall'
  ]
  for (frame = 0; frame < fps * 215; frame++) {
    if (frame === 37) press('start')
    if (frame === 69) press('job0')
    const r = g.run
    if (r) {
      const key = r.phase + r.wave
      if (cues[key] === undefined) cues[key] = frame
      if (r.phase === 'play' && frame >= acted) {
        const order = bot(r, 1)
        if (r.focus !== order) press('job' + order)
        acted = frame + 8
        if (r.wave === 5 && r.foes.some((e) => e.type === 5)) cues.lastBoss = frame
      }
      if (r.phase === 'draft' && g.phaseAge > 1.64) {
        const best = r.options.slice().sort((a, b) => priorities.indexOf(a) - priorities.indexOf(b))[0]
        press('pick' + r.options.indexOf(best))
      }
      if (r.phase === 'lost') throw Error('Demonstration lost')
      if (r.phase === 'won' && wonAt < 0) wonAt = frame
    }
    g.update(1 / fps)
    frames.push(
      JSON.stringify({
        time: g.time,
        sceneTime: g.sceneTime,
        run: g.run,
        anim: g.anim,
        phaseAge: g.phaseAge,
        profile: g.profile,
        newRecord: g.newRecord,
        unlockText: g.unlockText,
        newOutfit: g.newOutfit
      })
    )
    if (wonAt > 0 && frame > wonAt + fps * 2.45) break
  }
  if (wonAt < 0) throw Error('Did not finish the run')
  const cuts = [
    [0, Math.floor(fps * 7.29)],
    [cues.draft1 - 30, cues.draft1 + 61],
    [cues.play4 + 120, cues.play4 + 245],
    [cues.play5, cues.play5 + 125],
    [cues.lastBoss - 65, cues.lastBoss + 21],
    [Math.max(cues.lastBoss + 21, cues.clear5 - 21), frames.length]
  ]
  const film = []
  for (const [start, end] of cuts) {
    for (let idx = Math.max(start, (film[film.length - 1] ?? -1) + 1); idx < end; idx++) film.push(idx)
  }
  console.log({ cues, frames: frames.length, clips: film.length, secs: film.length / fps })
  const sequence = new Map(film.map((n, i) => [n, i]))
  const sounds = {},
    sound = (name) => {
      if (!sounds[name]) {
        const file = path.join(root, '喵王别眨眼/sound', name + '.mp3')
        const data = cp.execFileSync(
          ffmpeg,
          ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(rate), '-f', 'f32le', 'pipe:1'],
          { maxBuffer: 16777216, windowsHide: true }
        )
        sounds[name] = new Float32Array(data.buffer, data.byteOffset, data.length / 4)
      }
      return sounds[name]
    }
  const audio = new Float32Array(Math.ceil((film.length / fps) * rate))
  function mix(name, at, gain, dur = 1000) {
    const sample = sound(name),
      start = Math.round(at * rate)
    const len = Math.min(audio.length - start, sample.length, Math.floor(dur * rate))
    for (let j = 0; j < len; j++) audio[j + start] += sample[j] * gain * Math.min(1, (len - j) / 1660)
  }
  mix('home', 0, 0.52, 37 / fps)
  mix('battle', 37 / fps, 0.57)
  for (const e of sfx)
    if (sequence.has(e.frame)) mix(e.name, sequence.get(e.frame) / fps, 0.83 * (volume[e.name] || 0.9))
  for (let t = 0; t < audio.length; t++)
    audio[t] = Math.tanh(audio[t] * 1.38) * Math.min(1, t / 800, (audio.length - t) / 12000)
  fs.writeFileSync(tmp('score.raw'), Buffer.from(audio.buffer))
  const encoder = cp.spawn(
    ffmpeg,
    [
      '-y',
      '-nostdin',
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-vcodec',
      'rawvideo',
      '-s',
      '720x1440',
      '-pix_fmt',
      'rgba',
      '-r',
      String(fps),
      '-i',
      'pipe:0',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-i',
      tmp('score.raw'),
      '-vcodec',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'veryfast',
      '-crf',
      '19',
      '-threads',
      '4',
      '-acodec',
      'aac',
      '-b:a',
      '96k',
      '-movflags',
      '+faststart',
      '-shortest',
      out
    ],
    { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true }
  )
  const ended = once(encoder, 'close')
  let i = 0
  for (const idx of film) {
    const state = JSON.parse(frames[idx])
    state.run = state.run && Object.assign(Object.create(Run.prototype), state.run)
    state.anim = Object.assign(new Effects(), state.anim)
    Object.assign(g, state)
    g.render()
    // A brief ring indicates the exact position and moment of each real input.
    for (const [at, x, y] of taps)
      if (idx >= at && idx - at < 12 && idx !== 37) {
        const f = (idx - at) / 12,
          c = g.ctx
        c.save()
        c.globalAlpha = 0.84 * (1 - f)
        g.b.circle(x, y, 9 + 21 * f, 'rgba(255,248,196,.14)', '#fff', 3)
        g.b.circle(x, y, 4 + 5 * f, 'rgba(255,249,205,.8)', '#ffbc31', 1.3)
        c.restore()
      }
    if (!encoder.stdin.write(g.canvas.data())) await once(encoder.stdin, 'drain')
    if (++i % 180 === 0) console.log('Rendered', i, 'of', film.length)
  }
  encoder.stdin.end()
  const [status] = await ended
  if (status !== 0) throw Error('ffmpeg ' + status)
  fs.unlinkSync(tmp('score.raw'))
  fs.rmdirSync(work)
  console.log('Verified export', out, fs.statSync(out).size)
}
record().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
