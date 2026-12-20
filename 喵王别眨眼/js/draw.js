'use strict'

const manifest = require('./assets')
const { clamp } = require('./sim')
const PI = Math.PI,
  TAU = 2 * PI
const INK = '#41201d',
  CREAM = '#fff3d4',
  NAVY = '#123352'
const FONT = '"PingFang SC","Microsoft YaHei","Heiti SC","Hiragino Sans GB","Noto Sans CJK SC",sans-serif'
const palettes = {
  gold: ['#fff38a', '#ffcc36', '#ff9d1c', '#d45d0b', '#74310f', '#fffcc0'],
  tomato: ['#ff8770', '#ff503f', '#e42a26', '#aa1918', '#63221b', '#ffd889'],
  ocean: ['#67dbff', '#26a4e6', '#0c75c7', '#08518f', '#0f365e', '#d0ffff'],
  sea: ['#81f7cd', '#2bd0a0', '#07ab85', '#00755f', '#15504a', '#cefff8'],
  sand: ['#fffde0', '#ffe2a7', '#ffc171', '#c27635', '#72380e', '#ffffdd'],
  dim: ['#e3e7ec', '#b9c6cc', '#97a0ac', '#6e7784', '#424255', '#fffaef']
}
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3)

function layout(w, h, top, bottom) {
  const scale = Math.min(w / 390, (h - top - bottom) / 632)
  const H = h / scale,
    y = top / scale,
    edge = H - bottom / scale,
    span = edge - y
  const cardH = clamp(span * 0.238, 148, 189)
  const tipH = clamp(span * 0.063, 39, 51)
  const cardY = edge - cardH - tipH - 5
  const barH = clamp(span * 0.112, 69, 93)
  const rail = cardY - barH - 23
  const seaTop = y + Math.max(96, (rail - y) * 0.26)
  const seaEnd = rail - 31
  const cx = [69.5, 195, 320.5]
  return {
    W: 390,
    H,
    top: y,
    edge,
    span,
    center: (edge + y) / 2,
    scale,
    xOffset: (w - 390 * scale) * 0.5,
    cardH,
    tipH,
    cardY,
    barH,
    rail,
    seaTop,
    seaEnd,
    cx,
    water: seaEnd - seaTop,
    barY: rail + 14 + barH * 0.5,
    pos: (x, p) => [195 + (x - 0.5) * 390 * (0.91 + 0.09 * clamp(p, 0, 1)), seaTop + p * (seaEnd - seaTop)]
  }
}

class Brush {
  constructor(ctx, images) {
    this.c = ctx
    this.images = images
    this.measureCache = Object.create(null)
    this.cacheCount = 0
  }
  gradient(y, h, colors, x = 0, diagonal = 0) {
    const g = this.c.createLinearGradient(x, y, x + diagonal, y + h)
    for (let i = 0; i < colors.length; i++) {
      const col = colors[i]
      if (Array.isArray(col)) g.addColorStop(col[0], col[1])
      else g.addColorStop(i / (colors.length - 1), col)
    }
    return g
  }
  path(x, y, w, h, r) {
    const c = this.c
    r = Math.max(0, Math.min(r, h * 0.5, w * 0.5))
    c.beginPath()
    c.moveTo(x + r, y)
    c.lineTo(x + w - r, y)
    c.quadraticCurveTo(x + w, y, x + w, y + r)
    c.lineTo(x + w, y + h - r)
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    c.lineTo(x + r, y + h)
    c.quadraticCurveTo(x, y + h, x, y + h - r)
    c.lineTo(x, y + r)
    c.quadraticCurveTo(x, y, x + r, y)
    c.closePath()
  }
  paint(fill, stroke, lw = 1) {
    const c = this.c
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke && lw > 0) {
      c.strokeStyle = stroke
      c.lineWidth = lw
      c.stroke()
    }
  }
  rr(x, y, w, h, r, fill, line, lw = 1) {
    if (w <= 0 || h <= 0) return
    this.path(x, y, w, h, r)
    this.paint(fill, line, lw)
  }
  rect(x, y, w, h, fill) {
    this.c.fillStyle = fill
    this.c.fillRect(x, y, w, h)
  }
  oval(x, y, rx, ry, fill, line, lw = 1) {
    if (rx <= 0 || ry <= 0) return
    const c = this.c
    c.beginPath()
    if (c.ellipse) c.ellipse(x, y, rx, ry, 0, 0, TAU)
    else {
      c.save()
      c.translate(x, y)
      c.scale(rx, ry)
      c.arc(0, 0, 1, 0, TAU)
      c.restore()
    }
    this.paint(fill, line, lw)
  }
  circle(x, y, r, fill, line, lw = 1) {
    this.oval(x, y, r, r, fill, line, lw)
  }
  poly(points, fill, line, lw = 1, close = true) {
    const c = this.c
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    if (close) c.closePath()
    this.paint(fill, line, lw)
  }
  line(x, y, a, b, col, w = 1) {
    this.poly([x, y, a, b], null, col, w, false)
  }
  // Stroke Chinese captions at small sizes so they remain legible over spray and timber.
  text(value, x, y, size, color = '#fff', opt = {}) {
    const c = this.c,
      s = String(value)
    const weight = opt.weight || 'bold'
    c.font = weight + ' ' + size + 'px ' + FONT
    if (opt.max) {
      const key = weight + '|' + size + '|' + s
      let width = this.measureCache[key]
      if (!width) {
        if (this.cacheCount >= 550) {
          this.measureCache = Object.create(null)
          this.cacheCount = 0
        }
        width = this.measureCache[key] = c.measureText(s).width
        this.cacheCount++
      }
      if (width > opt.max)
        c.font = weight + ' ' + Math.max(7, Math.floor(((size * opt.max) / width) * 10) / 10) + 'px ' + FONT
    }
    c.textAlign = opt.align || 'center'
    c.textBaseline = 'middle'
    if (opt.shadow) {
      c.fillStyle = opt.shadow
      c.fillText(s, x, y + (opt.drop || 2))
    }
    if (opt.stroke && c.strokeText) {
      c.strokeStyle = opt.stroke
      c.lineWidth = opt.sw || 3
      c.strokeText(s, x, y)
    }
    c.fillStyle = color
    c.fillText(s, x, y)
  }
  // Draw a sprite inside a box, preserving its original proportions.
  sprite(key, x, y, w, h = w, angle = 0, flip = false) {
    if (typeof key === 'number') key = 'i' + key
    const rec = manifest.sprites[key],
      file = rec ? rec[0] : key
    const im = this.images[file]
    if (!im) return
    const sw = rec ? rec[3] : im.width,
      sh = rec ? rec[4] : im.height
    const k = Math.min(w / sw, h / sh),
      dw = sw * k,
      dh = sh * k
    const c = this.c
    if (angle || flip) {
      c.save()
      c.translate(x, y)
      if (angle) c.rotate(angle)
      if (flip) c.scale(-1, 1)
      x = 0
      y = 0
    }
    if (rec) c.drawImage(im, rec[1], rec[2], sw, sh, x - dw / 2, y - dh / 2, dw, dh)
    else c.drawImage(im, x - dw / 2, y - dh / 2, dw, dh)
    if (angle || flip) c.restore()
  }
  patch(name, x, y, w, h, sy = 0, sh = 1, sx = 0, sw = 1) {
    const im = this.images[name]
    if (!im || w <= 0 || h <= 0 || sh <= 0) return
    this.c.drawImage(im, sx * im.width, sy * im.height, sw * im.width, sh * im.height, x, y, w, h)
  }
  spark(x, y, s, col = '#fff8c9', angle = 0) {
    const c = this.c
    c.save()
    c.translate(x, y)
    if (angle) c.rotate(angle)
    c.beginPath()
    c.moveTo(0, -s)
    c.quadraticCurveTo(s * 0.08, -s * 0.09, s * 0.76, 0)
    c.quadraticCurveTo(s * 0.12, s * 0.05, 0, s)
    c.quadraticCurveTo(-s * 0.09, s * 0.1, -s * 0.76, 0)
    c.quadraticCurveTo(-s * 0.13, -s * 0.09, 0, -s)
    this.paint(col)
    c.restore()
  }
  burst(x, y, r, angle, col, n = 13) {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.beginPath()
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n,
        b = a + (PI / n) * 0.89
      c.moveTo(0, 0)
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      c.lineTo(Math.cos(b) * r, Math.sin(b) * r)
    }
    this.paint(col)
    c.restore()
  }
  bubble(x, y, w, h, palette = 'gold', depth = 5, r = h / 2) {
    const p = palettes[palette]
    this.rr(x, y + depth + 2, w, h, r, 'rgba(53,20,12,.24)')
    this.rr(x, y + depth, w, h, r, p[3], p[4], 2.8)
    this.rr(x, y, w, h, r, this.gradient(y, h, [p[0], p[1], p[2]]), p[4], 2.6)
    this.rr(x + 2.8, y + 2.5, w - 5.6, h - 5, r - 2, this.gradient(y, h, [p[5], 'rgba(255,255,255,.21)']), null)
    this.rr(
      x + 3.8,
      y + 4,
      w - 7.6,
      h - 7.6,
      r - 3,
      this.gradient(y, h, [
        [0, p[0]],
        [0.48, p[1]],
        [1, p[2]]
      ])
    )
    const c = this.c
    c.save()
    c.globalAlpha *= 0.48
    this.rr(
      x + Math.min(w * 0.25, r * 0.65),
      y + 5,
      Math.min(w * 0.32, 47),
      Math.min(3.2, h * 0.072),
      2,
      '#fff'
    )
    c.restore()
  }
  button(x, y, w, h, label, palette = 'gold', size = 21, pressed = false, icon = null) {
    const off = pressed ? 3 : 0,
      small = h < 45
    const light = palette === 'gold' || palette === 'sand'
    this.bubble(x - w / 2, y - h / 2 + off, w, h, palette, pressed ? 1 : small ? 3 : 5, Math.min(26, h * 0.45))
    const iconW = icon === null ? 0 : h * 0.59
    const tx = x + (iconW ? iconW * 0.58 : 0)
    if (iconW) this.sprite(icon, x - w * 0.5 + h * 0.52, y + off, iconW)
    this.text(label, tx, y + off + 1, size, light ? '#622a19' : '#fffce9', {
      stroke: light ? '#fff2a5' : palettes[palette][4],
      sw: small ? 1.7 : 2.7,
      max: w - 20 - iconW,
      shadow: light ? null : palettes[palette][4]
    })
  }
  panel(x, y, w, h) {
    this.rr(x + 1, y + 8, w, h, 25, 'rgba(9,24,43,.35)')
    this.rr(x, y + 4, w, h, 25, '#8f461e', '#44221e', 3)
    this.rr(x, y, w, h, 24, this.gradient(y, h, ['#ffe19b', '#d88e42', '#b95f28']), '#582a1d', 2.5)
    this.rr(x + 4, y + 4, w - 8, h - 8, 21, '#ffda85', '#fff8bf', 1.5)
    this.rr(
      x + 7.5,
      y + 7.5,
      w - 15,
      h - 15,
      18,
      this.gradient(y, h, ['#fff8db', '#ffedc4', '#ffdc95']),
      '#ac6023',
      2
    )
    this.rr(x + 11, y + 11, w - 22, h - 22, 15, null, 'rgba(255,255,255,.65)', 1.6)
  }
  ribbon(x, y, w, label, size = 23) {
    const a = x - w * 0.5,
      b = x + w * 0.5
    this.poly(
      [a + 14, y - 11, a - 23, y - 7, a - 13, y + 8, a - 21, y + 23, a + 23, y + 18, a + 25, y - 5],
      '#b92820',
      '#67231b',
      2
    )
    this.poly(
      [b - 14, y - 11, b + 23, y - 7, b + 13, y + 8, b + 21, y + 23, b - 23, y + 18, b - 25, y - 5],
      '#b92820',
      '#67231b',
      2
    )
    this.rr(a, y - 19, w, 41, 9, this.gradient(y - 19, 41, ['#ff7560', '#dd3624', '#ba2316']), '#6a291a', 2.5)
    this.rr(a + 3, y - 16, w - 6, 35, 7, null, '#ffbc65', 1.5)
    this.text(label, x, y + 1, size, '#fffcdf', { stroke: '#822411', sw: 3.5, max: w - 24, shadow: '#832a14' })
  }
  glyph(kind, x, y, s = 1, col = '#fff6d4') {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    if (kind === 'pause') {
      this.rr(-7.5, -9, 5.5, 18, 2, col)
      this.rr(2, -9, 5.5, 18, 2, col)
    } else if (kind === 'close') {
      this.line(-6, -6, 6, 6, col, 4)
      this.line(-6, 6, 6, -6, col, 4)
    } else if (kind === 'next' || kind === 'prev') {
      if (kind === 'prev') c.scale(-1, 1)
      this.poly([-4, -7, 3, 0, -4, 7], null, col, 4, false)
    } else if (kind === 'gear') {
      for (let j = 0; j < 8; j++) {
        c.rotate(PI / 4)
        this.rr(-2.1, -11, 4.2, 5, 1, col)
      }
      this.circle(0, 0, 7.2, null, col, 4.7)
    } else if (kind === 'mute' || kind === 'sound') {
      this.poly([-10, -4, -6, -4, 0, -9, 0, 9, -6, 4, -10, 4], col, col, 1.5)
      if (kind === 'mute') {
        this.line(4, -4, 11, 4, col, 2.4)
        this.line(11, -4, 4, 4, col, 2.4)
      } else
        for (const r of [5, 9]) {
          c.beginPath()
          c.arc(0, 0, r, -0.79, 0.79)
          this.paint(null, col, 2.3)
        }
    } else if (kind === 'lock') {
      this.rr(-8, -2, 16, 13, 3, col)
      c.beginPath()
      c.arc(0, -2, 5, PI, TAU)
      this.paint(null, col, 3)
      this.circle(0, 3, 1.8, '#836146')
      this.line(0, 3, 0, 7, '#836146', 1.9)
    } else if (kind === 'check') {
      this.poly([-8, -1, -2, 6, 9, -7], null, col, 4, false)
    } else if (kind === 'paw') {
      this.oval(0, 4.2, 6.5, 5, col)
      for (let i = 0; i < 4; i++) this.oval(-7.2 + 4.8 * i, i === 0 || i === 3 ? -2 : -6, 2.05, 2.65, col)
    }
    c.restore()
  }
  roundButton(x, y, r, icon, palette = 'ocean', pressed = false) {
    const off = pressed ? 2 : 0
    this.bubble(x - r, y - r + off, r * 2, r * 2, palette, pressed ? 1 : 3, r)
    this.glyph(icon, x, y + off, r / 17, palette === 'gold' || palette === 'sand' ? '#783815' : '#fffcea')
  }
  meter(x, y, w, h, t, colors, track = '#48282a', edge = '#32191c') {
    this.rr(x, y, w, h, h * 0.5, track, edge, 1.5)
    if (t <= 0) return
    const ww = (w - 3.5) * clamp(t, 0, 1)
    this.rr(x + 1.75, y + 1.75, ww, h - 3.5, h / 2, this.gradient(y, h, colors))
    if (ww > 5) this.rr(x + 3, y + 2.7, ww - 4, (h - 5) * 0.24, 2, 'rgba(255,255,255,.46)')
  }
}
module.exports = { Brush, layout, TAU, PI, INK, CREAM, NAVY, palettes, mix, ease }
