'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const { browser, record } = require('./browser-util.cjs')
const { url, onlineHTML, decode } = require('../tools/pages.cjs')

async function run() {
  const dir = process.argv[2] && path.resolve(process.argv[2])
  const endpoint = dir ? pathToFileURL(path.join(dir, 'index.html')).href : url
  const b = await browser()
  try {
    const context = await b.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
      if (r.url().startsWith('https:') && !r.url().startsWith(url)) errors.push('unexpected request ' + r.url())
    })
    const file = async (name) => {
      if (dir) return fs.readFileSync(path.join(dir, name))
      const response = await context.request.get(url + name, { timeout: 45000 })
      assert.equal(response.status(), 200, name + ' should be publicly readable')
      return response.body()
    }
    const qr = await decode(await file('qr.png'))
    const share = await decode(await file('share.png'))
    assert.equal(qr, url)
    assert.equal(share, url)
    for (const name of ['cover.jpg', 'icon.png']) assert.ok((await file(name)).length > 1024)
    console.log('Both codes verified:', qr)
    const response = await page.goto(dir ? endpoint : qr, { waitUntil: 'load', timeout: 60000 })
    if (!dir) assert.equal(response.status(), 200)
    assert.equal(page.url(), endpoint)
    assert.ok((await response.body()).equals(Buffer.from(onlineHTML())), 'published HTML must match this build')
    await page.waitForSelector('#screen', { state: 'visible' })
    await page.waitForSelector('#boarding', { state: 'detached' })
    await page.waitForTimeout(700)
    await record(page, 'pages-home')
    const tap = async (x, y, ms) => {
      await page.touchscreen.tap(x, y)
      await page.waitForTimeout(ms)
    }
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('miao.port.save.v1'))?.saved)
    await tap(197, 670, 240)
    await tap(69, 688, 1170)
    await tap(195, 690, 1440)
    await tap(313, 684, 1390)
    await record(page, 'pages-battle')
    await tap(356, 25, 180)
    const state = await saved()
    assert.equal(state.archers, 1)
    assert.ok(state.stats.guns >= 1)
    assert.ok(state.stats.koi >= 1)
    console.log('Touch controls:', state.archers, 'archer,', state.stats.guns, 'cannon,', state.stats.koi, 'koi')
    await page.reload({ timeout: 60000 })
    await page.waitForTimeout(700)
    await tap(196, 672, 700)
    await page.keyboard.press('Space')
    await page.waitForTimeout(180)
    assert.ok((await saved()).clock > state.clock, 'save should resume and advance')
    const desktop = await b.newPage({ viewport: { width: 1366, height: 790 } })
    desktop.on('pageerror', (err) => errors.push(err.message))
    await desktop.goto(endpoint, { timeout: 60000 })
    await desktop.waitForTimeout(650)
    await desktop.keyboard.press('Enter')
    await desktop.keyboard.press('1')
    await desktop.waitForTimeout(1200)
    await desktop.keyboard.press('Space')
    await desktop.waitForTimeout(250)
    assert.ok(await desktop.evaluate(() => JSON.parse(localStorage.getItem('miao.port.save.v1'))?.saved?.stats.fish > 0))
    await record(desktop, 'pages-desktop-pause', true)
    assert.deepEqual(errors, [])
    console.log('PASS', endpoint, 'HTML matched, touch, summons, save/resume and desktop keyboard')
  } finally {
    for (const ctx of b.contexts()) {
      for (const p of ctx.pages()) await p.goto('about:blank').catch(() => {})
      await ctx.close().catch(() => {})
    }
    await b.close()
  }
}
run().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
