'use strict'
const { createCanvas, Image } = require('@napi-rs/canvas')
const { Game } = require('../../喵王别眨眼/js/app')
const { TICK } = require('../../喵王别眨眼/js/sim')
const { bot } = require('./balance.cjs')
const path = require('node:path'),
  fs = require('node:fs')
const root = path.resolve(__dirname, '../../喵王别眨眼')
const out = path.resolve(__dirname, '../检查')
const noop = () => {}
function game() {
  let data = ''
  const g = new Game({
    canvas: createCanvas(390, 844),
    source: (src) => fs.readFileSync(path.join(root, src)),
    image: () => new Image(),
    write: (s) => {
      data = s
    },
    read: () => data,
    sfx: noop,
    music: noop,
    vibrate: noop,
    unlock: noop
  })
  return g
}
async function take() {
  const a = game()
  a.resize(390, 844, 1, 0, 0)
  if (!(await a.load())) throw Error('Asset load failure: ' + a.error)
  const snap = (name) => {
    a.render()
    fs.writeFileSync(path.join(out, name + '.png'), a.canvas.toBuffer('image/png'))
  }
  for (const [w, h, dpr, top, bot, name] of [
    [390, 844, 1, 0, 0, 'home'],
    [390, 844, 1, 81, 34, 'home-safe'],
    [320, 568, 1, 64, 14, 'home-small']
  ]) {
    a.resize(w, h, dpr, top, bot)
    a.update(0.04)
    snap(name)
  }
  a.resize(390, 844, 1, 65, 24)
  for (const id of ['settings', 'map', 'guide', 'badges']) {
    a.open(id)
    snap(id)
    if (id === 'guide') {
      a.tab = 1
      snap('foes')
    }
    if (id === 'badges') {
      a.tab = 1
      snap('closet')
    }
    a.close()
  }
  a.begin(0)
  snap('ready')
  a.resize(320, 568, 1, 64, 8)
  snap('ready-small')
  a.resize(390, 844, 1, 0, 0)
  a.watch(0)
  let wait = 0,
    pic = 0
  const saved = {}
  for (let i = 0; i < 14000 && a.run.phase !== 'won' && a.run.phase !== 'lost'; i++) {
    const r = a.run
    if (r.phase === 'draft' && a.phaseAge > 0.5) {
      snap('draft' + r.wave)
      a.choose(r.options[0])
    }
    if (r.active && wait <= 0) {
      a.watch(bot(r, 1))
      wait = 0.44
    }
    wait -= TICK
    a.update(TICK)
    if (r.surge && r.surge.t > 0.365 && !saved.surge) {
      snap('surge')
      saved.surge = true
    }
    for (const [name, w, t] of [
      ['catch', 1, 0.74],
      ['hire', 1, 2.1],
      ['gun', 1, 3.63],
      ['full', 2, 4.5],
      ['crowd', 3, 6],
      ['cannon', 4, 6.3],
      ['boss', 5, 6.3]
    ]) {
      if (!saved[name] && r.wave === w && r.elapsed > t) {
        saved[name] = true
        snap(name)
      }
    }
    if (r.wave === 3 && !saved.pause) {
      a.pause()
      snap('pause')
      a.close()
      saved.pause = true
    }
  }
  a.update(1.1)
  snap(a.run.phase)
  a.home(false)
  a.open('badges')
  snap('rewards')
  a.close()
  a.wear(1)
  for (const port of [1, 2]) {
    a.begin(port)
    a.watch(0)
    for (let j = 0; j < 230; j++) a.update(TICK)
    snap('zone' + port)
  }
  for (let j = 0; j < 2200; j++) a.update(TICK)
  snap('lost')
}
module.exports = { game }
if (require.main === module)
  take().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
