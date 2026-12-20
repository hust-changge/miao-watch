'use strict'
const { Run, TICK } = require('../../喵王别眨眼/js/sim')
const dirs = ['新手', '轮换', '熟练', '只炮击', '只养弓', '只捞鱼']
function bot(r, style) {
  let order = 0
  if (style === 5) return 0
  if (style === 4) return !r.full && r.fish >= r.hireCost ? 1 : 0
  if (style === 3) return r.fish >= 2 ? 2 : 0
  if (style === 0) {
    if (r.fish < 2) return 0
    if (r.archers < 3 && r.fish >= r.hireCost) return 1
    return !r.full && r.fish >= r.hireCost + 3 ? 1 : 2
  }
  if (style === 1) {
    if (!(r.marks & 1)) return 0
    if (!(r.marks & 2)) return r.fish >= r.hireCost ? 1 : 0
    return r.fish >= 2 ? 2 : 0
  }
  if (!(r.marks & 1)) return 0
  if (!r.full && r.fish >= r.hireCost && !(r.marks & 2)) return 1
  if (r.fish < 2) return 0
  if (!(r.marks & 4)) return 2
  if (!(r.marks & 2)) return r.fish >= r.hireCost ? 1 : 0
  return order
}
function simulate(port, seed, style, log = false, stop = 40) {
  const r = new Run(port, seed)
  let dt = 0,
    last = 0,
    changes = 0,
    detail = []
  const take = [
    'bow',
    'rain',
    'fleet',
    'koi',
    'pierce',
    'echo',
    'fire',
    'blast',
    'net',
    'lucky',
    'heal',
    'wall',
    'ice',
    'bait',
    'gift'
  ]
  let rand = seed
  function random() {
    rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0
    return rand / 4294967296
  }
  const delay = () => [1.83, 0.37, 0.12, 0.35, 0.42, 0.4][style] * (0.86 + 0.36 * random())
  while (r.clock < 1200 && r.wave <= stop && r.phase !== 'won' && r.phase !== 'lost') {
    if (r.phase === 'draft') {
      let id = r.options[Math.floor(random() * 3)]
      if (style === 2) {
        if (!r.options.some((v) => take.indexOf(v) < 6)) r.redraw()
        id = r.options.slice().sort((a, b) => take.indexOf(a) - take.indexOf(b))[0]
      }
      r.choose(id)
    }
    if (r.active && (dt <= 0 || r.phase === 'ready')) {
      const v = bot(r, style)
      if (r.focus !== v) {
        r.watch(v)
        changes++
      }
      dt = delay()
    }
    r.step(TICK)
    dt -= TICK
    const events = r.flush()
    if (events.some((e) => e.type === 'clear' || e.type === 'lost')) {
      detail.push([
        r.wave,
        Math.round(r.clock - last),
        r.hp,
        r.fish,
        r.archers,
        r.stats.koi,
        r.stats.sinks,
        r.stats.escaped
      ])
      last = r.clock
    }
  }
  if (log) console.log(dirs[style], port, JSON.stringify(detail), r.mods, r.phase)
  return {
    hp: r.hp,
    win: r.phase === 'won',
    wave: r.wave,
    koi: r.stats.koi,
    t: r.clock,
    steps: changes,
    score: r.score,
    stars: r.starCount
  }
}
function series(n) {
  const rows = []
  for (let p = 0; p < 4; p++)
    for (let i = 0; i < (p === 3 ? 3 : 6); i++) {
      const games = Array.from({ length: n }, (_, j) => simulate(p, 412 + j * 337, i))
      const avg = (k) => Math.round((games.reduce((s, g) => s + Number(g[k]), 0) / games.length) * 10) / 10
      rows.push({
        p,
        style: dirs[i],
        wins: games.filter((g) => g.win).length + '/' + games.length,
        wave: avg('wave'),
        hp: avg('hp'),
        stars: avg('stars'),
        kois: avg('koi'),
        seconds: avg('t'),
        actions: avg('steps'),
        score: avg('score')
      })
    }
  console.table(rows)
}
if (require.main === module) {
  for (let i = 0; i < 5; i++) simulate(0, 197, i, true)
  series(Number(process.argv[2] || 16))
}
module.exports = { simulate, bot }
