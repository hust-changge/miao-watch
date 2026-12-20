'use strict'
const path = require('node:path'),
  fs = require('node:fs'),
  JSZip = require('jszip')
const assert = require('node:assert/strict')
const { Script } = require('node:vm')
const root = path.resolve(__dirname, '../../喵王别眨眼')
const name = path.resolve(root, '../喵王别眨眼-微信小游戏.zip')
const meta = require(path.join(root, 'js', 'assets.js'))
const read = (file) => fs.readFileSync(path.join(root, file))
async function build() {
  const zip = new JSZip()
  const app = ['game.js', 'game.json', 'project.config.json']
  const files = app.slice()
  for (const sub of ['art', 'sound', 'js']) {
    for (const f of fs.readdirSync(path.join(root, sub)).sort())
      if (!f.startsWith('.')) files.push(sub + '/' + f)
  }
  assert.equal(JSON.parse(read('project.config.json')).compileType, 'game')
  assert.equal(JSON.parse(read('game.json')).deviceOrientation, 'portrait')
  for (const img of Object.values(meta.files)) assert.ok(files.includes('art/' + img))
  assert.ok(files.includes('art/invite.jpg'))
  let total = 0
  for (const file of files) {
    const d = read(file)
    assert.ok(d.length > 0)
    if (file.endsWith('.js')) {
      const src = d.toString('utf8')
      new Script(src, { filename: file })
      for (const dep of src.matchAll(/require\(['"]([.\/A-Za-z]+)['"]\)/g)) {
        const name = path.posix.join(path.posix.dirname(file), dep[1] + '.js')
        assert.ok(files.includes(name), 'Missing required JS ' + name)
      }
    }
    total += d.length
    zip.file(file, d, { compression: /\.(js|json)$/.test(file) ? 'DEFLATE' : 'STORE', createFolders: false })
  }
  const data = await zip.generateAsync({
    type: 'nodebuffer',
    platform: 'DOS',
    compressionOptions: { level: 9 }
  })
  fs.writeFileSync(name, data)
  const check = await JSZip.loadAsync(fs.readFileSync(name), { checkCRC32: true })
  assert.deepEqual(Object.keys(check.files).sort(), files.slice().sort())
  for (const file of files) assert.ok((await check.file(file).async('nodebuffer')).equals(read(file)), file)
  console.log(
    'Verified',
    files.length,
    'files.',
    total,
    'source bytes,',
    data.length,
    'ZIP bytes. game.js at archive root.'
  )
}
build().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
