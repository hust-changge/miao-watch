'use strict'
const fs = require('node:fs'),
  path = require('node:path')
const docs = path.join(__dirname, '..'),
  root = path.join(docs, '..', '喵王别眨眼')
const web = (name) => path.join(docs, 'web', name)
const read = (file) => fs.readFileSync(file, 'utf8')
const uri = (file, mime) => 'data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64')
function build(test = false) {
  const registry = []
  for (const file of fs.readdirSync(path.join(root, 'js')).sort()) {
    if (!file.endsWith('.js')) continue
    const code = read(path.join(root, 'js', file))
    registry.push(JSON.stringify(file.slice(0, -3)) + ':function(module,require){\n' + code + '\n}')
  }
  const media = { wide: uri(web('wide.jpg'), 'image/jpeg') }
  const art = require(path.join(root, 'js', 'assets.js')).files
  for (const file of Object.values(art))
    media['art/' + file] = uri(path.join(root, 'art', file), file.endsWith('.jpg') ? 'image/jpeg' : 'image/png')
  for (const file of fs.readdirSync(path.join(root, 'sound')).sort()) {
    if (file.endsWith('.mp3')) media['sound/' + file] = uri(path.join(root, 'sound', file), 'audio/mpeg')
  }
  const player = read(web('player.js')) + (test ? '\nwindow.gameForTest=game;' : '')
  return read(web('page.html'))
    .replace('__FAVICON__', () => uri(web('favicon.png'), 'image/png'))
    .replace('__MEDIA__', () => JSON.stringify(media))
    .replace('__DEFINITIONS__', () => '{' + registry.join(',\n') + '}')
    .replace('__PLAYER__', () => player)
}
if (require.main === module) {
  const dest = path.resolve(docs, '../喵王别眨眼-点我试玩.html')
  const source = build()
  fs.writeFileSync(dest, source)
  console.log('Offline game', dest, fs.statSync(dest).size, 'bytes')
}
module.exports = build
