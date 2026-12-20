'use strict'
const { browser, url, filename, record, out } = require('./browser-util.cjs')
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const build = require('../tools/build.cjs')
const test = async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'miao-test-'))
  const source = path.join(temp, 'runner.html')
  fs.writeFileSync(source, build(true))
  assert.equal(fs.readFileSync(filename, 'utf8'), build(false), 'rebuild HTML first')
  const br = await browser(),
    errors = []
  try {
    const p = await br.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
    await p.addInitScript(() => {
      // Control only time. Every order below goes through the actual page handlers.
      window.requestAnimationFrame = () => 1
      let s = 997
      Math.random = () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0
        return s / 4294967296
      }
    })
    await p.goto(pathToFileURL(source).href)
    const ready = async () => {
      await p.waitForFunction(() => window.gameForTest && gameForTest.ready, undefined, { polling: 40 })
    }
    await ready()
    const hit = async (id) => {
      const pos = await p.evaluate((id) => {
        const g = gameForTest,
          q = g.controls.find((b) => b.id === id),
          box = g.canvas.getBoundingClientRect()
        if (!q) throw Error('Missing ' + id + ' in ' + g.controls.map((o) => o.id))
        return [box.left + q.x * g.L.scale + g.L.xOffset, box.top + q.y * g.L.scale]
      }, id)
      await p.touchscreen.tap(pos[0], pos[1])
    }
    const elapse = async (seconds) =>
      p.evaluate((t) => {
        const g = gameForTest
        for (let n = 0; n < Math.round(t * 60); n++) g.update(1 / 60)
        g.render()
      }, seconds)
    const read = () =>
      p.evaluate(() => {
        const a = gameForTest,
          r = a.run
        return {
          modal: a.modal,
          speed: a.speed,
          tab: a.tab,
          profile: a.profile,
          rec: a.saved && a.saved.wave,
          run: r
            ? {
                clock: r.clock,
                hp: r.hp,
                archers: r.archers,
                wave: r.wave,
                phase: r.phase,
                score: r.score,
                fish: r.fish,
                marks: r.marks,
                full: r.full,
                stats: r.stats,
                focus: r.focus,
                id: r.foes[0]?.id,
                aimed: r.aimed,
                options: r.options,
                rerolled: r.rerolled,
                port: r.port
              }
            : null
        }
      })
    await hit('settings')
    await hit('toggle0')
    await hit('toggle1')
    await hit('toggle2')
    await hit('done')
    await hit('map')
    await hit('map2')
    assert.equal((await read()).modal, 'map')
    await hit('close')
    await hit('guide')
    await hit('foes')
    assert.equal((await read()).tab, 1)
    await hit('close')
    await hit('badges')
    await hit('close')
    await hit('start')
    await elapse(1)
    assert.equal((await read()).run.clock, 0)
    await hit('job1')
    assert.equal((await read()).run.phase, 'ready')
    await hit('job0')
    await elapse(1.05)
    await hit('job1')
    await elapse(1.31)
    assert.equal((await read()).run.archers, 1)
    const lock = (await read()).run.id
    await hit('aim' + lock)
    assert.equal((await read()).run.aimed, lock)
    await hit('job2')
    await elapse(1.45)
    assert.equal((await read()).run.stats.koi, 1)
    await hit('pause')
    let state = await read()
    await elapse(5)
    assert.equal((await read()).run.clock, state.run.clock)
    await hit('home')
    assert.equal((await read()).rec, 1)
    await p.reload()
    await ready()
    assert.equal((await read()).rec, 1)
    assert.equal((await read()).profile.music, false)
    await hit('start')
    assert.equal((await read()).run.clock, state.run.clock)
    await hit('speed')
    assert.equal((await read()).speed, 2)
    await hit('speed')
    await hit('pause')
    await hit('again')
    await hit('cancel')
    await hit('resume')
    let draft = 0,
      prev = 0
    for (let n = 0; n < 220; n++) {
      state = await read()
      const r = state.run
      if (r.phase === 'won' || r.phase === 'lost') break
      if (r.phase === 'draft') {
        await elapse(0.55)
        if (!r.rerolled) {
          await hit('reroll')
          await elapse(0.45)
          const after = await read()
          assert.ok(after.run.options.every((id) => !r.options.includes(id)))
        }
        if (!draft) await p.screenshot({ path: path.join(out, 'browser-upgrade.png') })
        await hit('pick0')
        draft++
        continue
      }
      if (r.phase === 'clear') {
        await elapse(1.12)
        continue
      }
      const cost = await p.evaluate(() => gameForTest.run.hireCost)
      const target = !(r.marks & 1) ? 0 : !(r.marks & 2) ? (r.fish >= cost ? 1 : 0) : r.fish >= 2 ? 2 : 0
      if (target !== r.focus) await hit('job' + target)
      if (r.wave > prev) {
        console.log('Browser wave', r.wave, 'hp', r.hp, 'time', r.clock.toFixed(2))
        prev = r.wave
      }
      await elapse(0.56)
      if (r.wave === 5 && r.clock % 3 < 0.55) await p.screenshot({ path: path.join(out, 'browser-fight.png') })
    }
    await elapse(1.5)
    state = await read()
    console.log('Browser result', JSON.stringify(state.run))
    assert.equal(draft, 4)
    assert.equal(state.run.phase, 'won')
    assert.equal(state.profile.wins, 1)
    assert.ok(state.profile.stars[0] > 0)
    await p.screenshot({ path: path.join(out, 'browser-win.png') })
    await hit('next')
    assert.equal((await read()).run.port, 1)
    await hit('job0')
    await elapse(25)
    await elapse(1)
    assert.equal((await read()).run.phase, 'lost')
    await hit('next')
    assert.equal((await read()).run.phase, 'ready')
    await hit('pause')
    await hit('home')
    await hit('map')
    await hit('map3')
    assert.equal((await read()).modal, 'change')
    await hit('cancel')
    await hit('map3')
    await hit('yes')
    await hit('start')
    assert.equal((await read()).run.port, 3)
    await hit('pause')
    await hit('home')
    await p.reload()
    await ready()
    await hit('map')
    await hit('map0')
    await hit('yes')
    await p.setViewportSize({ width: 320, height: 568 })
    await p.evaluate(() => window.dispatchEvent(new Event('resize')))
    await hit('start')
    await hit('job0')
    await elapse(1.02)
    await hit('job1')
    await elapse(1.29)
    assert.equal((await read()).run.archers, 1)
    await p.evaluate(() => window.dispatchEvent(new Event('blur')))
    await p.evaluate(() => window.dispatchEvent(new Event('focus')))
    await elapse(1)
    assert.equal((await read()).modal, 'pause')
    assert.deepEqual(errors, [])
    console.log(
      'PASS browser campaign, rerolls, loading, persistence, loss, retry, map locks, no network requests.'
    )
    await p.goto('about:blank')
    await p.close()
  } finally {
    for (const ctx of br.contexts()) await ctx.close().catch(() => {})
    await br.close()
    fs.unlinkSync(source)
    fs.rmdirSync(temp)
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
