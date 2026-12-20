'use strict'
const path = require('node:path'),
  fs = require('node:fs')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const sharp = require('sharp')
const docs = path.join(__dirname, '..'),
  root = path.join(docs, '..', '喵王别眨眼')
const { Brush } = require('../../喵王别眨眼/js/draw')
const { files } = require('../../喵王别眨眼/js/assets')
async function make() {
  const images = {}
  for (const name of ['cover', 'logo', 'icons', 'guards', 'crew', 'fleet'])
    images[name] = await loadImage(path.join(root, 'art', files[name]))
  const c = createCanvas(1000, 800),
    ctx = c.getContext('2d'),
    b = new Brush(ctx, images)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  b.patch('cover', 0, 0, 1000, 800, 0.104, 0.5625)
  b.sprite('logo', 500, 116, 587, 210, -0.018)
  await sharp(c.toBuffer('image/png'))
    .resize(800, 640)
    .jpeg({ mozjpeg: true, quality: 87 })
    .toFile(path.join(root, 'art', 'invite.jpg'))
  fs.copyFileSync(path.join(root, 'art', 'invite.jpg'), path.join(docs, '分享素材', '微信转发图-800x640.jpg'))
  await sharp(path.join(docs, '原画', 'wide.png'))
    .resize(1740)
    .jpeg({ quality: 81, mozjpeg: true })
    .toFile(path.join(docs, 'web', 'wide.jpg'))
}
make().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
