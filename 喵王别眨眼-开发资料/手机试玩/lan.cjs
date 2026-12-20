'use strict'
// Optional, manually launched companion. The phone endpoint serves one HTML
// buffer at an unguessable URL. No directory listing, uploads, tracking or tunneling.
const http = require('node:http'),
  os = require('node:os'),
  crypto = require('node:crypto')
const fs = require('node:fs'),
  path = require('node:path'),
  cp = require('node:child_process')
const makeQR = require('./qrcode')
const root = path.resolve(__dirname, '../..')
const file = path.join(root, '喵王别眨眼-点我试玩.html')
const private4 = (ip) => /^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip)
const escapeText = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k]
  )
function qrCode(url) {
  const qr = makeQR(0, 'M')
  qr.addData(url)
  qr.make()
  return qr
}
function candidates(interfaces) {
  const out = []
  for (const [name, entries] of Object.entries(interfaces))
    for (const a of entries || []) {
      if (a.internal || !(a.family === 'IPv4' || a.family === 4) || !private4(a.address)) continue
      if (
        /vmware|hyper-v|virtualbox|vEthernet|wireguard|tailscale|docker|wsl|tunnel|bluetooth|vpn|loopback/i.test(
          name
        )
      )
        continue
      if (!out.some((item) => item.ip === a.address)) out.push({ name, ip: a.address })
    }
  return out.sort((a, b) => Number(/Wi-?Fi|无线|WLAN/i.test(b.name)) - Number(/Wi-?Fi|无线|WLAN/i.test(a.name)))
}
function listen(server, ip, port = 0) {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, ip, () => {
      server.off('error', reject)
      server.on('error', () => {})
      resolve(server.address().port)
    })
  })
}
function response(res, code, type, data, head = false) {
  res.writeHead(code, {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
    'Content-Length': Buffer.byteLength(data)
  })
  res.end(head ? '' : data)
}
async function serve(ip, html) {
  const token = '/play/' + crypto.randomBytes(14).toString('hex')
  let host = ''
  const server = http.createServer((req, res) => {
    if (req.headers.host !== host || req.url !== token || !['GET', 'HEAD'].includes(req.method)) {
      response(res, 404, 'text/plain', 'Not found')
      return
    }
    response(res, 200, 'text/html; charset=utf-8', html, req.method === 'HEAD')
  })
  server.requestTimeout = 15000
  server.headersTimeout = 10000
  server.keepAliveTimeout = 1000
  // Prefer a stable origin for saves on recurring sessions. Fall back if it is busy.
  let port
  try {
    port = await listen(server, ip, 46987)
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e
    port = await listen(server, ip)
  }
  host = ip + ':' + port
  return { server, url: 'http://' + host + token }
}
function landing(items) {
  const logo = fs.readFileSync(path.join(__dirname, '../web/favicon.png')).toString('base64')
  const cards = items
    .map(
      (a) =>
        '<article><b>' +
        escapeText(a.name) +
        '</b>' +
        qrCode(a.url).createSvgTag(7, 28) +
        '<a href="' +
        a.url +
        '">' +
        escapeText(a.url) +
        '</a></article>'
    )
    .join('')
  return (
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>喵王别眨眼 · 手机试玩</title>' +
    '<style>*{box-sizing:border-box}body{margin:0;padding:42px 10px;min-height:100vh;text-align:center;color:#fff7d7;background:linear-gradient(145deg,#06355b,#127891);font:16px/1.65 "Microsoft YaHei",sans-serif}header img{width:76px;border:4px solid #ffda75;border-radius:23px}h1{margin:4px auto 0}section{display:flex;gap:24px;flex-wrap:wrap;justify-content:center;margin:26px auto}article{background:#fffdf6;color:#164363;padding:16px 20px;border-radius:20px;max-width:365px;box-shadow:0 9px 18px #00203f55}a{display:block;overflow-wrap:anywhere;color:#145577;font-size:13px}svg{display:block;margin:8px auto;max-width:100%;height:auto;shape-rendering:crispEdges}small{color:#bee8ee;display:block}</style>' +
    '<header><img src="data:image/png;base64,' +
    logo +
    '"><h1>喵王别眨眼</h1></header>' +
    '<div>手机连到同一个 Wi-Fi，用系统相机或浏览器扫码试玩</div><section>' +
    cards +
    '</section>' +
    '<small>这是网页试玩码。若微信拦截本地地址，请使用手机自带浏览器。</small>' +
    '<small>仅在信任的局域网使用。关掉命令窗口即可停止，试玩入口最多开放 30 分钟。</small></html>'
  )
}
async function main() {
  const html = fs.readFileSync(file)
  const list = candidates(os.networkInterfaces())
  if (!list.length) throw Error('没有找到可用的局域网地址。请先连接家庭 Wi-Fi 或手机热点。')
  const items = []
  // Bind only to the selected private interface, never 0.0.0.0.
  for (const item of list) {
    try {
      items.push({ ...item, ...(await serve(item.ip, html)) })
      break
    } catch (err) {}
  }
  if (!items.length) throw Error('无法在当前网络创建试玩入口，请检查本机网络设置。')
  const page = landing(items)
  const local = http.createServer((req, res) => {
    if (req.url !== '/' || req.method !== 'GET') {
      response(res, 404, 'text/plain', 'Not found')
      return
    }
    response(res, 200, 'text/html; charset=utf-8', page)
  })
  const port = await listen(local, '127.0.0.1')
  const localUrl = 'http://127.0.0.1:' + port + '/'
  console.log('喵王别眨眼 · 同网手机试玩\n请在信任的局域网中使用。仅提供试玩单页。')
  console.log('二维码页面  ' + localUrl)
  for (const it of items) console.log('手机地址    ' + it.url)
  console.log(
    '手机和电脑连同一网络，用手机系统相机扫浏览器中的码。\n按回车或关闭窗口即可停止。入口最多开放 30 分钟。'
  )
  const stop = () => {
    for (const it of items) it.server.close()
    local.close()
    process.exit(0)
  }
  process.once('SIGINT', stop)
  process.stdin.once('data', stop)
  setTimeout(stop, 30 * 60 * 1000)
  if (process.platform === 'win32') {
    const op = cp.spawn('rundll32.exe', ['url.dll,FileProtocolHandler', localUrl], {
      windowsHide: true,
      stdio: 'ignore'
    })
    op.on('error', () => {})
    op.unref()
  }
}
if (require.main === module)
  main().catch((err) => {
    console.error(err.message)
    process.exit(1)
  })
module.exports = { candidates, serve, qrCode, landing }
