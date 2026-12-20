'use strict'
const { browser, url, record } = require('./browser-util.cjs')
const assert = require('node:assert/strict')
async function preview() {
  const b = await browser(),
    errors = []
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('response', (r) => {
      if (/^https?:/.test(r.url())) errors.push('external resource ' + r.url())
    })
    await p.goto(url)
    await p.waitForTimeout(680)
    console.log(await p.title())
    const pic = async (n) => record(p, 'chrome-' + n)
    await pic('home')
    const tap = async (x, y) => {
      await p.touchscreen.tap(x, y)
      await p.waitForTimeout(120)
    }
    await tap(197, 670)
    await pic('start')
    await tap(69, 688)
    await p.waitForTimeout(1000)
    await tap(195, 690)
    await p.waitForTimeout(1210)
    await tap(313, 684)
    await p.waitForTimeout(1190)
    await pic('play')
    await tap(356, 25)
    await pic('pause')
    let save = await p.evaluate(() => localStorage.getItem('miao.port.save.v1'))
    console.log('Real touch input save', save && JSON.parse(save).saved?.stats)
    assert.ok(save)
    save = JSON.parse(save)
    assert.equal(save.saved.archers, 1)
    assert.ok(save.saved.stats.guns >= 1)
    await p.reload()
    await p.waitForTimeout(580)
    await pic('resume')
    await tap(196, 672)
    await p.waitForTimeout(240)
    await p.keyboard.press('Space')
    await p.waitForTimeout(120)
    save = await p.evaluate(() => JSON.parse(localStorage.getItem('miao.port.save.v1')))
    assert.ok(save.saved.clock > 3)
    assert.deepEqual(errors, [])
    const desk = await b.newPage({ viewport: { width: 1366, height: 790 }, deviceScaleFactor: 1 })
    await desk.goto(url)
    await desk.waitForTimeout(600)
    await record(desk, 'chrome-desktop', true)
    await desk.keyboard.press('Enter')
    await desk.keyboard.press('1')
    await desk.waitForTimeout(610)
    await record(desk, 'chrome-desk-play', true)
    console.log('Passed: offline HTML, real mobile touches, summon, pause, reload, desktop controls')
  } finally {
    for (const ctx of b.contexts()) {
      for (const page of ctx.pages()) await page.goto('about:blank').catch(() => {})
      await ctx.close().catch(() => {})
    }
    await b.close()
  }
}
preview().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
