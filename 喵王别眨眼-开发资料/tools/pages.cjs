'use strict'
// The public site has its own branch. Only write the web player and sharing assets.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const sharp = require('sharp')
const jsQR = require('jsqr')
const qrcode = require('../手机试玩/qrcode.js')
const { Brush } = require('../../喵王别眨眼/js/draw.js')
const { files } = require('../../喵王别眨眼/js/assets.js')
const build = require('./build.cjs')

const root = path.resolve(__dirname, '../..')
const art = path.join(root, '喵王别眨眼', 'art')
const url = 'https://hust-changge.github.io/miao-watch/'

function onlineHTML() {
  const desc = '看哪只猫，哪只猫才开工！捞鱼、招弓手、开炮，召唤锦鲤击退五波鼠海盗。'
  const meta = [
    '<link rel="canonical" href="' + url + '">',
    '<meta name="description" content="' + desc + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:locale" content="zh_CN">',
    '<meta property="og:title" content="喵王别眨眼 · 守住猫咪海港">',
    '<meta property="og:description" content="' + desc + '">',
    '<meta property="og:url" content="' + url + '">',
    '<meta property="og:image" content="' + url + 'cover.jpg">',
    '<meta property="og:image:width" content="800">',
    '<meta property="og:image:height" content="640">',
    '<meta property="og:image:alt" content="喵王和伙伴们登上码头，准备迎战鼠海盗">',
    '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="apple-touch-icon" href="icon.png">'
  ].join('\n')
  const wait = '<div id="boarding" role="status">正在驶入晴风港…</div>'
  return build()
    .replace('</title>', '</title>\n' + meta)
    .replace('</style>', '#boarding{position:fixed;inset:0;display:grid;place-items:center;color:#fff5cf;background:linear-gradient(#1596cf,#084c85);font-weight:bold;letter-spacing:2px;pointer-events:none}\n</style>')
    .replace('<script>', wait + '\n<script>')
    .replace('game.load()', "game.load()\nwindow.requestAnimationFrame(() => document.getElementById('boarding').remove())")
}

function matrix() {
  const code = qrcode(0, 'H')
  code.addData(url)
  code.make()
  return code
}

// Always leave four clear modules on each side, without interpolating cells.
function paintQR(ctx, code, x, y, cell) {
  const count = code.getModuleCount()
  const side = (count + 8) * cell
  ctx.fillStyle = '#fff'
  ctx.fillRect(x, y, side, side)
  ctx.fillStyle = '#000'
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) ctx.fillRect(x + (col + 4) * cell, y + (row + 4) * cell, cell, cell)
    }
  }
}
function standalone(code) {
  const size = (code.getModuleCount() + 8) * 24
  const canvas = createCanvas(size, size)
  paintQR(canvas.getContext('2d'), code, 0, 0, 24)
  return sharp(canvas.toBuffer('image/png')).png({ palette: true, colours: 2 }).toBuffer()
}

async function poster(code) {
  const images = {}
  for (const key of ['cover', 'logo', 'crew']) images[key] = await loadImage(path.join(art, files[key]))
  const canvas = createCanvas(1080, 1620)
  const ctx = canvas.getContext('2d')
  const b = new Brush(ctx, images)
  ctx.save()
  ctx.scale(3, 3)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  b.patch('cover', 0, 0, 360, 360, 0.043, 0.703)
  b.patch('cover', 0, 359, 360, 181, 0.744, 0.256)
  b.sprite('logo', 180, 56, 275, 98, -0.016)
  b.spark(53, 79, 6.4, '#fff9c4', 0.21)
  b.spark(305, 26, 7.5, '#ffffda', 0.15)
  b.panel(13, 361, 334, 159)
  b.ribbon(106, 397, 128, '扫码开玩', 24)
  for (const [i, key] of ['catch', 'hire', 'gun'].entries()) {
    const x = 53 + 53 * i
    b.oval(x, 473, 20, 3, 'rgba(142,73,18,.22)')
    b.sprite(key, x, 450, 48, 48)
    b.text(['捞鱼', '招弓手', '开炮'][i], x, 489.5, 14, '#58251a', { sw: 2.2, stroke: '#fffae2' })
  }
  const modules = code.getModuleCount() + 8
  const cell = Math.floor(395 / modules)
  const size = modules * cell
  const x = Math.round(798 - size / 2)
  const y = Math.round(1321 - size / 2)
  b.rr(x / 3 - 4, y / 3 - 4, size / 3 + 8, size / 3 + 8, 10, '#fff', '#be712e', 2)
  ctx.restore()
  paintQR(ctx, code, x, y, cell)
  return sharp(canvas.toBuffer('image/png')).png({ palette: true, colours: 256, dither: 0.48 }).toBuffer()
}

async function decode(image) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data
}

async function publish(dest) {
  const code = matrix()
  const qr = await standalone(code)
  const share = await poster(code)
  for (const png of [qr, share]) {
    assert.equal(await decode(png), url)
    const small = await sharp(png).resize(480).jpeg({ quality: 70 }).toBuffer()
    assert.equal(await decode(small), url)
  }
  const html = onlineHTML()
  assert.ok(!html.includes('window.gameForTest'))
  assert.ok(html.includes('id="boarding"') && html.includes("getElementById('boarding').remove()"))
  fs.mkdirSync(dest, { recursive: true })
  fs.writeFileSync(path.join(dest, '.nojekyll'), '')
  fs.writeFileSync(path.join(dest, 'index.html'), html)
  fs.copyFileSync(path.join(art, 'invite.jpg'), path.join(dest, 'cover.jpg'))
  await sharp(path.join(root, '喵王别眨眼-开发资料', '分享素材', '头像-512.png'))
    .resize(180, 180)
    .png({ palette: true })
    .toFile(path.join(dest, 'icon.png'))
  fs.writeFileSync(path.join(dest, 'qr.png'), qr)
  fs.writeFileSync(path.join(dest, 'share.png'), share)
  fs.writeFileSync(path.join(root, '喵王别眨眼-二维码.png'), qr)
  fs.writeFileSync(path.join(root, '喵王别眨眼-扫码游玩.png'), share)
  console.log('Site ready in', dest)
  console.log('Verified both QR codes at full size and as compressed 480px JPEGs:', url)
}

if (require.main === module) {
  const dest = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'dist')
  publish(dest).catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
}
module.exports = { url, onlineHTML, decode }
