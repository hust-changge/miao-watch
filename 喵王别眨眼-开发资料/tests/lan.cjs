'use strict'
const assert = require('node:assert/strict')
const path = require('node:path'),
  fs = require('node:fs')
const { candidates, serve, landing } = require('../手机试玩/lan.cjs')
const sharp = require('sharp'),
  jsQR = require('jsqr')
const file = fs.readFileSync(path.join(__dirname, '../../喵王别眨眼-点我试玩.html'))
async function test() {
  const address = (ip) => [{ family: 'IPv4', address: ip, internal: false }]
  const ns = candidates({
    'VMware Network Adapter': address('192.168.5.1'),
    'Wi-Fi': address('192.168.1.5'),
    notPrivate: address('198.51.100.2'),
    Ethernet: address('172.16.0.3')
  })
  assert.deepEqual(
    ns.map((a) => a.ip),
    ['192.168.1.5', '172.16.0.3']
  )
  const api = await serve('127.0.0.1', file)
  try {
    const html = landing([{ name: 'Wi-Fi', url: api.url }])
    const svg = html.match(/<svg[\s\S]*?<\/svg>/)[0]
    const { data, info } = await sharp(Buffer.from(svg))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const result = jsQR(new Uint8ClampedArray(data), info.width, info.height)
    assert.equal(result.data, api.url)
    const page = await fetch(result.data)
    assert.equal(page.status, 200)
    assert.ok(file.equals(Buffer.from(await page.arrayBuffer())))
    const root = new URL(api.url).origin
    for (const x of ['/', '/game.js', '/play/', '/favicon.ico'])
      assert.equal((await fetch(root + x)).status, 404)
    assert.equal((await fetch(api.url, { method: 'POST' })).status, 404)
    assert.equal((await fetch(api.url, { method: 'HEAD' })).status, 200)
    console.log('PASS local-only test: real QR decoded, HTML matches, unrelated paths unavailable')
  } finally {
    api.server.close()
    if (api.server.closeAllConnections) api.server.closeAllConnections()
  }
}
test().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
