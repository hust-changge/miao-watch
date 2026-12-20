'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const { game } = require('./pictures.cjs')
const { bot } = require('./balance.cjs')
const { TICK, Run } = require('../../喵王别眨眼/js/sim')
const { Game } = require('../../喵王别眨眼/js/app')
const { PERKS } = require('../../喵王别眨眼/js/content')
const out = path.resolve(__dirname, '../检查')
async function check() {
  let rnd = 79
  Math.random = () => {
    rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0
    return rnd / 4294967296
  }
  const app = game()
  app.resize(390, 844, 1, 49, 32)
  const image = app.host.image
  let attempts = 0
  app.host.image = () => {
    if (!attempts++) throw Error('art read interrupted')
    return image()
  }
  assert.equal(await app.load(), false)
  assert.ok(app.error)
  assert.equal(await app.load(), true)
  const capture = (name) => {
    app.render()
    fs.writeFileSync(path.join(out, name + '.png'), app.canvas.toBuffer('image/png'))
  }
  const tap = (id) => {
    app.render()
    const btn = app.controls.find((v) => v.id === id)
    assert.ok(btn, id + ' missing from ' + app.controls.map((c) => c.id))
    const x = btn.x * app.L.scale + app.L.xOffset,
      y = btn.y * app.L.scale
    app.down(x, y)
    app.up(x, y)
  }
  assert.equal(app.outfitCount, 1)
  assert.equal(app.unlocked(1), false)
  tap('badges')
  tap('looks')
  tap('outfit2')
  assert.equal(app.profile.outfit, 0)
  tap('close')
  const attemptsPerMap = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    assert.ok(++attemptsPerMap[i] <= 8, 'Could not earn three stars on map ' + i)
    assert.equal(app.unlocked(i), true)
    tap('map')
    tap('map' + i)
    tap('start')
    assert.equal(app.run.port, i)
    let n = 0
    while (n < 18000 && !['won', 'lost'].includes(app.run.phase)) {
      const r = app.run
      if (r.active && n % 12 === 0) app.watch(bot(r, 1))
      if (r.phase === 'draft' && app.phaseAge > 0.45) {
        if (!r.rerolled && !r.options.some((x) => ['bow', 'fleet', 'koi', 'pierce', 'fire'].includes(x))) {
          app.reroll()
        } else {
          const id =
            ['bow', 'fleet', 'koi', 'pierce', 'fire', 'heal', 'wall', 'net', 'blast', 'rain'].find((x) =>
              r.options.includes(x)
            ) || r.options[0]
          app.choose(id)
        }
      }
      app.update(TICK)
      n++
    }
    app.update(1.5)
    console.log('Voyage', i + 1, app.run.phase, app.run.hp, 'of', app.run.maxHp, 'stars', app.run.starCount)
    const earned = app.run.starCount
    assert.ok(['won', 'lost'].includes(app.run.phase))
    tap('back')
    if (earned < 3) {
      assert.ok(app.profile.stars[i] >= earned)
      i--
      continue
    }
    if (i === 0) {
      assert.equal(app.unlocked(3), true)
      assert.equal(app.hasNewBadges(), true)
      tap('badges')
      assert.equal(app.tab, 1)
      tap('outfit1')
      tap('close')
      assert.equal(app.cat('front'), 'admiral_front')
    }
  }
  assert.equal(app.stars, 9)
  tap('badges')
  tap('looks')
  tap('outfit2')
  app.update(2)
  capture('collection-max')
  tap('close')
  assert.equal(app.cat('cheer'), 'wizard_cheer')
  const restored = new Game(app.host)
  assert.equal(restored.stars, 9)
  assert.equal(restored.profile.outfit, 2)
  tap('map')
  tap('map3')
  tap('start')
  tap('job0')
  for (let i = 0; i < 70; i++) app.update(TICK)
  capture('endless-wizard')
  const r = app.run
  for (const p of PERKS) r.mods[p.id] = 1
  tap('pause')
  tap('nextPerk')
  assert.equal(app.perkPage, 1)
  capture('perk-pages')
  tap('prevPerk')
  tap('prevPerk')
  assert.equal(app.perkPage, 2)
  tap('resume')
  app.hide()
  app.show()
  assert.equal(app.modal, 'pause')
  assert.equal(Run.restore(JSON.parse(app.host.read()).saved).wave, 1)
  // A malformed checkpoint must not discard a valid profile.
  const data = JSON.parse(app.host.read())
  data.saved.work = null
  app.host.read = () => JSON.stringify(data)
  const recovery = new Game(app.host)
  assert.equal(recovery.profile.outfit, 2)
  assert.equal(recovery.saved, null)
  console.log(
    'PASS read retry, full 9 stars, outfit locks and persistence, reward switching, all upgrade pages, safe recovery'
  )
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
