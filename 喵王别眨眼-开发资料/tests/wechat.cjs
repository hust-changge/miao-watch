'use strict'
const assert = require('node:assert/strict'),
  vm = require('node:vm'),
  fs = require('node:fs'),
  path = require('node:path')
const { createCanvas, Image } = require('@napi-rs/canvas')
const root = path.resolve(__dirname, '../../喵王别眨眼')
const { Game } = require(path.join(root, 'js/app'))
const entry = fs.readFileSync(path.join(root, 'game.js'), 'utf8')
const store = new Map()
const out = path.join(__dirname, '../检查')
const assetFile = (src) => path.join(root, src)
const timers = () => new Promise((r) => setTimeout(r, 25))
async function setup(legacy = false, unstable = false) {
  let g,
    cb,
    date = 1000000,
    canvases = 0,
    vibrations = 0,
    reads = 0
  const ev = {},
    audio = [],
    log = []
  let w = 390,
    h = 844
  const info = () => ({
    windowWidth: w,
    windowHeight: h,
    pixelRatio: 2,
    safeArea: { top: 44, bottom: h - 34 },
    statusBarHeight: 44
  })
  const wx = {
    createCanvas() {
      canvases++
      return createCanvas(1, 1)
    },
    getSystemInfoSync: info,
    getStorageSync(k) {
      reads++
      if (unstable) throw Error('unavailable')
      return store.get(k)
    },
    setStorageSync(k, s) {
      if (unstable) throw Error('unavailable')
      store.set(k, s)
    },
    createImage() {
      assert.equal(canvases, 1)
      const im = new Image()
      const proto = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(im), 'src')
      Object.defineProperty(im, 'src', {
        set(s) {
          assert.ok(fs.existsSync(assetFile(s)), s)
          proto.set.call(im, fs.readFileSync(assetFile(s)))
        },
        get() {
          return proto.get.call(im)
        }
      })
      return im
    },
    showShareMenu(o) {
      assert.equal(o.withShareTicket, false)
    },
    createInnerAudioContext(options) {
      if (legacy && options) throw Error('No WebAudio')
      const a = {
        stopped: true,
        disposed: false,
        onError(fn) {
          this.error = fn
        },
        stop() {
          this.stopped = true
        },
        play() {
          assert.ok(!this.disposed && fs.existsSync(assetFile(this.src)))
          log.push(this.src)
          this.stopped = false
        },
        destroy() {
          this.disposed = true
        }
      }
      audio.push(a)
      return a
    },
    vibrateShort() {
      vibrations++
    }
  }
  if (!legacy) {
    wx.getWindowInfo = info
    wx.getMenuButtonBoundingClientRect = () => ({ top: 48, bottom: 80, left: w - 90 })
  }
  for (const n of [
    'TouchStart',
    'TouchMove',
    'TouchEnd',
    'TouchCancel',
    'Hide',
    'Show',
    'AudioInterruptionBegin',
    'AudioInterruptionEnd',
    'ShareAppMessage',
    'WindowResize'
  ]) {
    wx['on' + n] = (fn) => {
      ev[n] = fn
    }
  }
  const context = {
    wx,
    requestAnimationFrame: (fn) => {
      cb = fn
    },
    Date: { now: () => date },
    require(id) {
      if (id === './js/app')
        return {
          Game: class extends Game {
            constructor(host) {
              super(host)
              g = this
            }
          }
        }
      return require(path.join(root, id))
    }
  }
  vm.runInNewContext(entry, context, { filename: 'game.js' })
  for (let i = 0; i < 130 && !g.ready && !g.error; i++) await timers()
  assert.equal(g.error, '')
  assert.ok(g.ready)
  assert.equal(canvases, 1)
  assert.equal(reads, 1)
  const tick = (ms = 16) => {
    while (ms > 0) {
      const d = Math.min(ms, 100)
      date += d
      ms -= d
      cb(date)
    }
  }
  tick()
  function p(id, n = 1, alt = false) {
    const btn = g.controls.find((o) => o.id === id)
    assert.ok(btn, 'control ' + id + ' missing from ' + g.controls.map((k) => k.id))
    const x = btn.x * g.L.scale + g.L.xOffset,
      y = btn.y * g.L.scale
    if (id === 'pause') assert.ok(y - (btn.h * g.L.scale) / 2 >= (legacy ? 43 : 80))
    return alt ? { pageX: x, pageY: y, identifier: n } : { clientX: x, clientY: y, identifier: n }
  }
  const start = (t) => ev.TouchStart({ changedTouches: [t], touches: [t] })
  const end = (t) => ev.TouchEnd({ changedTouches: [t], touches: [] })
  const tap = (id, alt = false) => {
    const t = p(id, 0, alt)
    start(t)
    end(t)
    tick()
  }
  const resize = (x, y) => {
    w = x
    h = y
    ev.WindowResize()
    tick()
  }
  return {
    g,
    ev,
    log,
    p,
    start,
    end,
    tap,
    tick,
    resize,
    audio,
    get vibrate() {
      return vibrations
    }
  }
}

async function test() {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8'))
  assert.equal(cfg.compileType, 'game')
  assert.equal(cfg.appid, 'touristappid')
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, 'game.json'), 'utf8')).deviceOrientation, 'portrait')
  const a = await setup()
  const { g, ev, tick, tap, p, start, end } = a
  assert.ok(fs.existsSync(assetFile(ev.ShareAppMessage().imageUrl)))
  assert.equal(g.L.top, 83)
  tap('start')
  assert.equal(g.run.phase, 'ready')
  tick(500)
  assert.equal(g.run.clock, 0)
  tap('job1')
  assert.equal(g.run.phase, 'ready')
  const finger = p('job0', 11)
  start(finger)
  const extra = p('job2', 91)
  ev.TouchStart({ changedTouches: [extra], touches: [finger, extra] })
  ev.TouchEnd({ changedTouches: [extra], touches: [finger] })
  assert.equal(g.run.focus, 0)
  tick(1120)
  assert.equal(g.run.fish, 6)
  ev.TouchMove({ changedTouches: [p('job1', 11)], touches: [p('job1', 11)] })
  tick(1310)
  assert.equal(g.run.archers, 1)
  assert.equal(g.run.fish, 2)
  end(p('job1', 11))
  tap('job2', true)
  tick(1370)
  assert.equal(g.run.stats.koi, 1)
  assert.ok(a.vibrate > 0)
  assert.ok(a.log.some((k) => k.endsWith('koi.mp3')))
  fs.writeFileSync(path.join(out, 'wx-simulated.png'), g.canvas.toBuffer('image/png'))
  start(p('job0'))
  ev.TouchCancel({})
  assert.equal(g.pointer, null)
  tap('speed')
  assert.equal(g.speed, 2)
  tap('pause')
  assert.equal(g.modal, 'pause')
  const hold = g.run.clock
  tick(350)
  assert.equal(g.run.clock, hold)
  tap('toggle0')
  assert.equal(g.profile.music, false)
  tap('toggle2')
  assert.equal(g.profile.vibrate, false)
  tap('resume')
  tick(300)
  assert.ok(g.run.clock > hold + 0.43)
  ev.Hide()
  assert.equal(g.modal, 'pause')
  const clock = g.run.clock
  assert.ok(a.audio.every((au) => au.disposed))
  tick(7100)
  ev.Show()
  tick(400)
  assert.equal(g.run.clock, clock)
  tap('resume')
  tick(210)
  ev.AudioInterruptionBegin()
  tick(800)
  ev.AudioInterruptionEnd()
  tick()
  assert.equal(g.modal, 'pause')
  tap('home')
  assert.equal(g.run, null)
  assert.ok(g.saved)
  const checkpoint = g.saved
  a.resize(430, 932)
  assert.equal(g.canvas.width, 860)
  const b = await setup(true)
  assert.equal(b.g.profile.music, false)
  assert.equal(b.g.L.top, 44)
  assert.deepEqual(b.g.saved, checkpoint)
  b.tap('start')
  assert.equal(b.g.run.archers, 1)
  b.tap('pause')
  b.tap('again')
  b.tap('cancel')
  assert.equal(b.g.modal, 'pause')
  b.tap('again')
  b.tap('yes')
  assert.equal(b.g.run.phase, 'ready')
  assert.equal(b.g.run.fish, 3)
  const f = await setup(true, true)
  f.tap('start')
  assert.equal(f.g.saving, false)
  assert.equal(f.g.run.phase, 'ready')
  f.tap('job0')
  f.tick(1050)
  assert.equal(f.g.run.fish, 6)
  console.log(
    'PASS game.js with wx test doubles: screen, assets, multi-touch, move, cancel, audio, vibration, pause, hide, resize, save/restore, legacy fallback, storage error.'
  )
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
