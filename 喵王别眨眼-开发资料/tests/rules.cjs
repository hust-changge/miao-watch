'use strict'
const assert = require('node:assert/strict')
const { Run, TICK } = require('../../喵王别眨眼/js/sim')
const { PERKS, PERK, MAX_ARCHERS, FOES } = require('../../喵王别眨眼/js/content')
const { layout } = require('../../喵王别眨眼/js/draw')
const { simulate, bot } = require('./balance.cjs')
const advance = (r, n) => {
  for (let i = 0; i < n; i++) {
    r.step(TICK)
    r.flush()
  }
}
const active = () => {
  const r = new Run(0, 13619)
  r.watch(0)
  return r
}

function basic() {
  const r = new Run(0, 951)
  const initial = r.snapshot()
  advance(r, 1000)
  assert.deepEqual(r.snapshot(), initial)
  assert.equal(r.watch(1), false)
  for (const x of [-1, 3, 5, 1.1, '0', NaN]) assert.equal(r.watch(x), false)
  r.watch(0)
  advance(r, 30)
  assert.ok(Math.abs(r.work[0] - 0.5) < 1e-6)
  r.watch(2)
  advance(r, 10)
  const progress = r.work[2]
  r.watch(0)
  advance(r, 30)
  assert.equal(r.fish, 6)
  assert.equal(r.marks, 1)
  assert.equal(r.work[2], progress)
  for (let i = 0; i < 300; i++) r.watch(i % 3)
  assert.equal(r.fish, 6)
  assert.equal(r.archers, 0)
  assert.equal(r.stats.koi, 0)
  r.watch(1)
  advance(r, 74)
  assert.equal(r.archers, 1)
  assert.equal(r.fish, 2)
  assert.equal(r.marks, 3)
  r.watch(2)
  advance(r, 56)
  assert.equal(r.stats.guns, 1)
  assert.equal(r.stats.koi, 1)
  assert.equal(r.marks, 0)
  assert.equal(r.fish, 0)
  advance(r, 1)
  assert.equal(r.focus, 0)
  advance(r, 56)
  assert.ok(r.stats.sinks >= 1)
  assert.equal(r.surge, null)
  r.giveFish(300)
  assert.equal(r.fish, 99)
  r.watch(1)
  advance(r, 380)
  assert.equal(r.archers, MAX_ARCHERS)
  const before = r.stats.volleys
  advance(r, 100)
  assert.ok(r.stats.volleys > before)
  assert.equal(r.archers, MAX_ARCHERS)
  assert.equal(r.timers.length, MAX_ARCHERS)
}
function combat() {
  const r = active()
  const near = r.foes[0],
    far = r.foes[1]
  assert.equal(r.target(false), near)
  const previous = r.focus
  assert.ok(r.aim(far.id))
  assert.equal(r.target(true), far)
  assert.equal(r.target(false), far)
  assert.equal(r.focus, previous)
  assert.ok(r.aim(far.id))
  assert.equal(r.target(false), near)
  assert.equal(r.aim(-100), false)
  r.aim(near.id)
  r.hit(near, 150, 'arrow')
  r.step(TICK)
  assert.equal(r.aimed, 0)
  r.foes = []
  r.shots = []
  r.spawn(2, 1, 0)
  const shield = r.foes[0]
  assert.equal(r.arrowValue(shield, 4), 2)
  r.mods.pierce = 1
  assert.equal(r.arrowValue(shield, 4), 4)
  r.spawn(5, 2, 0)
  const boss = r.foes[1]
  assert.equal(r.arrowValue(boss, 4), 8)
  boss.p = boss.stop
  r.knock(boss, 0.3)
  assert.equal(boss.p, boss.stop)
  r.spawn(3, 0, 0)
  const mortar = r.foes[2]
  mortar.p = mortar.stop
  mortar.reload = 0.999
  r.step(TICK)
  assert.ok(r.shots.some((b) => b.kind === 'hostile'))
  const hp = r.hp
  advance(r, 40)
  assert.ok(r.hp < hp)
  const m = active()
  m.mods.ice = 1
  m.mods.blast = 1
  assert.ok(m.radius() > 0.36)
  m.foes[0].p = 0.7
  m.foes[0].hp = 90
  m.detonate({ id: m.foes[0].id, tx: m.foes[0].x, tp: 0.7, power: 20 })
  assert.equal(m.foes[0].ice, 3)
  assert.ok(m.foes[0].p < 0.65)
  const l = active()
  l.hp = 60
  l.mods.heal = 1
  l.mods.echo = 1
  for (const i of [2, 0, 1]) l.mark(i)
  assert.equal(l.marks, 7)
  l.tickSurge(TICK)
  assert.equal(l.marks, 2)
  assert.equal(l.hp, 66)
  const g = active()
  g.queue = []
  g.foes = []
  g.watch(2)
  g.fish = 10
  g.shots.push({ kind: 'hostile', t: 0, duration: 2, x: 0.5, p: 0, tx: 0.5, tp: 1, power: 120 })
  advance(g, 90)
  assert.equal(g.fish, 10)
  assert.equal(g.stats.guns, 0)
  advance(g, 32)
  assert.equal(g.phase, 'lost')
  assert.equal(g.hp, 0)
  const oldScore = g.score
  advance(g, 100)
  assert.equal(g.score, oldScore)
  assert.equal(g.watch(2), false)
}
function drafts() {
  for (const perk of PERKS) {
    const r = active()
    r.phase = 'draft'
    r.options = [perk.id]
    r.hp = 53
    assert.equal(r.choose('bad'), false)
    assert.equal(r.choose(perk.id), true)
    assert.equal(r.wave, 2)
    assert.equal(r.mod(perk.id), 1)
    assert.equal(r.phase, 'play')
    if (perk.id === 'wall') {
      assert.equal(r.maxHp, 130)
      assert.equal(r.hp, 98)
    }
    if (perk.id === 'net') assert.equal(r.yieldFish, 5)
    if (perk.id === 'bait') assert.equal(r.hireCost, 3)
    if (perk.id === 'fleet') assert.ok(r.duration(0) < 1)
  }
  const r = active()
  r.phase = 'draft'
  r.draft([])
  const first = r.options
  assert.ok(r.redraw())
  assert.equal(r.redraw(), false)
  assert.ok(r.options.every((v) => first.indexOf(v) < 0))
  for (const p of PERKS) r.mods[p.id] = p.max
  r.draft([])
  assert.equal(new Set(r.options).size, 3)
  assert.ok(r.options.every((id) => PERK[id]))
}
function persistence() {
  for (const raw of [null, '', {}, undefined, { ver: 213 }, [], 17]) assert.equal(Run.restore(raw), null)
  const bad = active().snapshot()
  for (const invalid of [
    { marks: 9 },
    { foes: [null] },
    { work: [1, 1, 'x'] },
    { timers: [1] },
    { shots: [{}] },
    { mods: { bad: 1 } },
    { step: null },
    { surge: { t: 1 } }
  ]) {
    assert.equal(Run.restore({ ...bad, ...invalid }), null)
  }
  const r = active()
  advance(r, 65)
  r.watch(1)
  advance(r, 89)
  r.watch(2)
  advance(r, 78)
  const data = r.snapshot(),
    saved = Run.restore(data)
  assert.deepEqual(data, saved.snapshot())
  assert.deepEqual(saved.flush(), [])
  for (let frame = 0; frame < 6000; frame++) {
    if (r.active && frame % 25 === 0) {
      const choice = bot(r, 1)
      r.watch(choice)
      saved.watch(choice)
    }
    if (r.phase === 'draft') {
      const v = r.options[0]
      r.choose(v)
      saved.choose(v)
    }
    advance(r, 1)
    advance(saved, 1)
    if (frame % 49 === 0) assert.deepEqual(r.snapshot(), saved.snapshot())
  }
  assert.deepEqual(r.snapshot(), saved.snapshot())
  assert.equal(r.phase, 'won')
  assert.equal(r.starCount, 3)
  assert.equal(Run.restore(r.snapshot()), null)
}
function devices() {
  const screens = [
    [320, 568, 66, 10],
    [360, 640, 66, 10],
    [375, 812, 88, 34],
    [390, 844, 81, 34],
    [430, 932, 101, 40],
    [768, 1024, 72, 30],
    [1024, 768, 68, 30],
    [812, 375, 20, 20],
    [360, 880, 86, 25]
  ]
  for (const v of screens) {
    const l = layout(...v)
    assert.ok(l.span >= 631.99)
    assert.ok(l.water >= 160)
    assert.ok(l.cardY + l.cardH + 28 < l.edge)
    assert.ok(l.rail - l.seaTop > 192)
    assert.ok(l.cardY > l.rail + 78)
    assert.ok(l.scale * 390 <= v[0] + 1e-6)
  }
}
function stress() {
  let state = 123
  const rand = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const tally = { runs: 0, maxBoats: 0, maxShots: 0, largestSave: 0, winning: 0, loss: 0 }
  for (let i = 0; i < 96; i++) {
    let r = new Run(i % 4, Math.floor(rand() * 4294967296))
    let next = 0
    for (let k = 0; k < 72000 && (r.active || r.phase === 'draft' || r.phase === 'clear'); k++) {
      if (r.active && k >= next) {
        const id = rand() > 0.48 ? Math.floor(rand() * 3) : bot(r, 1)
        r.watch(id)
        if (r.foes.length && rand() < 0.26) r.aim(r.foes[Math.floor(rand() * r.foes.length)].id)
        next = k + Math.floor(6 + rand() * 151)
      } else if (r.phase === 'draft') {
        if (rand() < 0.25) r.redraw()
        assert.equal(new Set(r.options).size, 3)
        r.choose(r.options[Math.floor(rand() * 3)])
      }
      r.step(TICK)
      r.flush()
      if (k % 13 === 0) {
        assert.ok(r.hp >= 0 && r.hp <= r.maxHp && r.fish >= 0 && r.fish <= 99)
        assert.ok(r.work.every((x) => x >= 0 && x <= 1))
        assert.ok(r.marks >= 0 && r.marks <= 7)
        assert.ok(r.archers <= MAX_ARCHERS && r.archers === r.timers.length)
        assert.ok(Number.isFinite(r.clock + r.score))
        assert.ok(
          r.foes.every((b) => Number.isFinite(b.p + b.hp + b.x) && b.p >= 0 && b.p <= 1 && FOES[b.type])
        )
        tally.maxBoats = Math.max(tally.maxBoats, r.foes.length)
        tally.maxShots = Math.max(tally.maxShots, r.shots.length)
      }
      if (k % 781 === 0 && r.hp > 0 && r.phase !== 'won') {
        const d = r.snapshot()
        tally.largestSave = Math.max(tally.largestSave, Buffer.byteLength(JSON.stringify(d)))
        r = Run.restore(d)
        assert.ok(r)
      }
    }
    tally.runs++
    if (r.phase === 'won') tally.winning++
    if (r.phase === 'lost') tally.loss++
  }
  assert.equal(tally.winning + tally.loss, tally.runs)
  assert.ok(tally.largestSave < 100000)
  console.log('Randomized inputs and saves', tally)
}
function campaign() {
  const results = []
  for (let p = 0; p < 3; p++) {
    const matches = Array.from({ length: 16 }, (_, i) => simulate(p, 41 + i * 107, 1))
    assert.ok(matches.filter((s) => s.win).length >= 12)
    assert.equal(simulate(p, 551, 5).win, false)
    results.push(matches.filter((s) => s.win).length)
  }
  const end = simulate(3, 3729, 1, false, 50)
  assert.ok(end.wave > 5 && !end.win)
  console.log('Rotating stations, wins / 16', results, 'endless wave reached', end.wave)
}
for (const test of [basic, combat, drafts, persistence, devices, campaign, stress]) {
  test()
  console.log('PASS', test.name)
}
