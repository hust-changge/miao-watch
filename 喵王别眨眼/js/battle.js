'use strict'
const { PORTS, FOES, JOBS, ARCHER_SPOTS, MAX_ARCHERS } = require('./content')
const { INK, CREAM, NAVY, mix, ease, TAU, PI } = require('./draw')
const { round } = require('./screens')
const { clamp } = require('./sim')
const SLEEP = ['sleep0', 'sleep1', 'sleep2'],
  AWAKE = ['catch', 'hire', 'gun']
const CARDS = [
  ['#c5fcfc', '#46d5ed', '#098eb3', '#15547a'],
  ['#e1ffad', '#8fdc75', '#25ab7a', '#176550'],
  ['#ffe5a8', '#ff9c59', '#ed633a', '#9d3826']
]
const slogan = (a) => {
  const r = a.run,
    n = a.anim.note
  if (r.surge) return '三枚爪印集齐！锦鲤冲浪！'
  if (n) return n.text
  if (r.phase === 'ready') return '点一下岗位，喵王就会盯着它'
  if (r.phase === 'clear') return '守住这一波，准备挑补给！'
  if (!r.stats.koi) {
    if (r.focus === 1 && !r.archers) return '弓手正在上岗，招好后就能开炮'
    if (r.focus === 2 && (r.marks & 3) === 3) return '正在装弹，开火就能召唤锦鲤！'
    if (r.archers === 0 && r.fish >= r.hireCost) return '鱼够啦！点中间，招一只弓手'
    if (r.focus === 2 && !r.hasTarget()) return '炮弹已就位，正等鼠船靠近'
    if ((r.marks & 3) === 3 && r.fish >= 2) return '点右边开炮，集齐三枚爪印！'
    if (r.fish < 2 && r.focus === 0) return '等渔猫捞上鱼，再点别的岗位'
    return '三个岗位各开工一次，召唤锦鲤'
  }
  if (r.fish >= 96) return '鱼舱快满啦，快开炮或招弓手！'
  if (r.focus === 1 && r.full) return '弓手已满员，继续盯着就能齐射'
  if (r.focus === 2 && !r.hasTarget()) return '前方暂无目标，装好炮弹等一等'
  if (r.foes.some((e) => e.type === 3 && e.reload > 0.43)) return '火药鼠要开炮了，快用锦鲤击退它'
  if (r.marks === 7) return '锦鲤就绪，等敌船出现就出击！'
  if (r.wave >= 2 && r.foes.length >= 2 && !r.aimed && r.elapsed < 5) return '点一下鼠船，弓手和炮手就会集火'
  if (r.focus === 0 && r.fish >= 9 && !(r.marks & 2))
    return r.full ? '点弓手齐射，别浪费鱼啦！' : '鱼够了，多招几只弓手！'
  if (r.foes.some((e) => e.type === 2) && !(r.marks & 4)) return '铁甲鼠怕炮，盯紧右边的炮手'
  return '集齐三枚爪印，召唤锦鲤冲浪'
}

function sea(a) {
  const { L, b, run: r, anim: fx } = a,
    c = b.c,
    t = a.sceneTime
  const name = PORTS[r.zone].sea
  const waterline = L.top + 58
  const horizon = [0.138, 0.132, 0.157][r.zone]
  const split = horizon + 0.06
  const edge = waterline + 33
  // The horizon stays under the HUD even on devices with a tall top inset.
  b.patch(name, -6, 0, 402, edge + 0.65, 0, split)
  b.patch(name, -6, edge, 402, L.rail + 10 - edge, split, 1 - split)
  b.rect(0, 0, 390, waterline + 10, b.gradient(0, waterline + 10, ['rgba(0,43,86,.31)', 'rgba(0,65,101,0)']))
  c.save()
  for (let i = 0; i < 46; i++) {
    const f = (0.7 + Math.sin(i * 0.71 + t * 1.94) * 0.25) * (i % 4 === 0 ? 1 : 0.54)
    const x = (23 + 137 * i + 4.3 * Math.sin(t * 0.66 + i)) % 390
    const p = ((i * 17) % 47) / 47
    const y = mix(waterline + 31, L.rail - 9, p) + Math.sin(t * 1.5 + i * 0.85) * 2.8
    const u = 1.7 + 0.95 * Math.sin(t * 2.1 + i * 5.85)
    c.globalAlpha = 0.67 * f
    if (i % 7 === 0) b.spark(x, y, u * 2, '#fffeed')
    else b.oval(x, y, u * (1.2 + p), 0.33 + p * 0.38, '#c8f8ff')
  }
  if (r.tide) {
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.9 + i / 3) % 1
      const y = mix(waterline + 23, L.rail, p)
      c.globalAlpha = 0.33 * Math.sin(p * PI)
      c.beginPath()
      c.moveTo(-4, y)
      for (let j = 0; j < 9; j++) c.quadraticCurveTo(j * 47 + 20, y + 12, j * 47 + 43, y)
      b.paint(null, '#ffe9ef', 3)
    }
  }
  c.restore()
  if (fx.flash > 0) b.rect(0, 0, 390, L.rail, 'rgba(255,43,21,' + 0.44 * fx.flash + ')')
}

function drawShip(a, e) {
  const { L, b, anim: fx } = a,
    c = b.c,
    t = a.sceneTime
  const [x, y] = L.pos(e.x, e.p)
  const p = e.p,
    v = e.type,
    spec = FOES[v],
    big = v === 5,
    hit = fx.hits[e.id] || 0
  const w = spec.size * ((big ? 0.9 : 0.81) + p * 0.23)
  const swing = Math.sin(t * 3.6 + e.id * 1.66)
  const bob = 1.7 * swing
  const running = e.p + 0.003 < e.stop
  const y0 = y + bob - (e.recoil > 0 ? 3 : 0)
  if (a.run.phase === 'play')
    a.hit('aim' + e.id, x, y, Math.max(51, w), Math.max(51, w), () => a.aim(e.id), 'aim')
  c.save()
  c.translate(x, y0)
  // Wake, foam and the boat are separate layers, keeping motion readable at low fps.
  b.oval(0, w * 0.33, w * 0.45, w * 0.143, 'rgba(0,34,76,.27)')
  const base = e.ice > 0 ? 'rgba(199,255,255,.85)' : 'rgba(215,253,255,.68)'
  if (running) {
    const len = (v === 1 ? 0.87 : 0.54) * w + Math.sin(t * 6.8 + e.id) * 3
    for (const s of [-1, 1]) {
      c.beginPath()
      c.moveTo(s * w * 0.075, w * 0.41)
      c.quadraticCurveTo(s * w * 0.36, w * 0.34, s * w * 0.54, -len)
      c.quadraticCurveTo(s * w * 0.5, w * 0.3, s * w * 0.31, w * 0.34)
      b.paint(base)
      for (let j = 0; j < 4; j++) {
        const u = (j * 0.25 + t * 1.42) % 1
        b.circle(s * (w * (0.34 + 0.16 * u) + 1), w * 0.28 - u * len, ((2.8 - u * 2) * w) / 51, base)
      }
    }
  } else {
    const ripple = (t * 0.95) % 1
    c.save()
    c.globalAlpha = 1 - ripple
    b.oval(0, w * 0.27, w * (0.39 + ripple * 0.28), w * (0.08 + ripple * 0.12), null, '#dbfdff', 1.7)
    c.restore()
  }
  if (e.ice > 0) {
    b.oval(0, w * 0.26, w * 0.55, w * 0.23, 'rgba(123,232,255,.76)', '#e3ffff', 1.6)
    b.sprite(7, w * 0.42, w * 0.2, 16)
  }
  const rot = 0.05 * swing + (hit > 0 ? 0.17 * Math.sin(hit * 35) : 0)
  b.sprite('ship' + v, 0, 0, w, w, rot)
  if (hit > 0.07) {
    b.spark(w * 0.18, -w * 0.08, w * 0.33, '#fff1ae', 0.5)
    b.spark(-w * 0.18, w * 0.04, w * 0.17, '#fff', -0.3)
  }
  b.oval(0, w * 0.39, w * 0.23, 1.75, base)
  if (a.run.aimed === e.id) {
    const d = w * 0.48 + 3 + 1.3 * Math.sin(t * 8),
      z = Math.min(10, w * 0.25)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const q = [i * (d - z), j * d, i * d, j * d, i * d, j * (d - z)]
        b.poly(q, null, '#9a260d', 4.4, false)
        b.poly(q, null, '#ffed52', 2.5, false)
      }
  }
  if (!big) {
    const ww = w * 0.78
    const color = v === 4 ? ['#fff99b', '#ffaf17'] : v === 2 ? ['#eaffff', '#86c0ef'] : ['#ff9982', '#f54c45']
    b.meter(-ww * 0.5, -w * 0.5 - 8, ww, 6.5, e.hp / e.max, color, '#67372c', '#583124')
  }
  if (e.type === 3 || big) {
    if (e.reload > 0.025) {
      const r = big ? 13 : 10,
        x = big ? w * 0.4 : 0,
        y = w * 0.35
      b.circle(x, y, r, '#771820', '#fff3b6', 1.6)
      c.beginPath()
      c.arc(x, y, r - 2, -PI * 0.5, -PI * 0.5 + TAU * e.reload)
      b.paint(null, e.reload < 0.72 ? '#ffab23' : '#fff591', 3)
      b.text('!', x, y + 1, big ? 17 : 13, '#fff')
    }
  }
  c.restore()
}
function shot(a, q) {
  const { b, L } = a,
    c = b.c
  const u = clamp(q.t / q.duration, 0, 1)
  let [sx, sy] = L.pos(q.x, q.p)
  const [tx, ty] = L.pos(q.tx, q.tp)
  if (q.kind === 'arrow') {
    sx = q.x * 390
    sy = L.rail - 30
  }
  const arc = q.kind === 'arrow' ? 15 : 52
  const parabolic = (t) => mix(sy, ty, t) - 4 * arc * t * (1 - t)
  const x = mix(sx, tx, u),
    y = parabolic(u)
  c.save()
  const dir = Math.atan2(ty - sy - 4 * arc * (1 - 2 * u), tx - sx)
  const isEnemy = q.kind === 'hostile'
  if (q.kind === 'arrow') {
    const col = q.volley ? '#ffe636' : '#fff3ab'
    c.translate(x, y)
    c.rotate(dir)
    b.line(-23, 0, -4, 0, 'rgba(255,246,167,.52)', q.volley ? 3 : 1.8)
    b.line(-12, 0, 2, 0, '#713421', 3.1)
    b.line(-12, 0, 2, 0, col, 1.6)
    b.poly([5, 0, -1, -3, -1, 3], q.volley ? '#ffff9a' : '#fff', INK, 0.8)
    b.poly([-10, 0, -14, -3, -13, 0, -14, 3], q.volley ? '#ffc736' : '#e63626')
  } else {
    b.oval(x, mix(sy, ty, u) + 6, 8, 3, 'rgba(8,44,64,.26)')
    for (let i = 0; i < 6; i++) {
      const p = Math.max(0, u - 0.053 * (6 - i))
      b.circle(
        mix(sx, tx, p),
        parabolic(p),
        2 + i * 0.98,
        isEnemy ? 'rgba(255,102,40,.65)' : 'rgba(255,236,121,.69)'
      )
    }
    b.circle(x, y, isEnemy ? 7.6 : 9, isEnemy ? '#fd712a' : '#31405a', isEnemy ? '#95232c' : '#1d2026', 2)
    b.circle(x - 2.7, y - 2.8, 2.8, '#fff9d9')
    if (isEnemy) b.circle(x, y, 3.3, '#ffe584')
  }
  c.restore()
}
function surge(a) {
  const { b, L, run: r } = a,
    c = b.c,
    s = r.surge
  if (!s) return
  const t = s.t,
    p = 1.13 - 1.57 * t
  const y = L.seaTop + L.water * p
  const x = 190 + 42 * Math.sin(t * 6 - 1.7)
  c.save()
  c.beginPath()
  c.rect(0, L.top + 58, 390, L.rail - L.top - 53)
  c.clip()
  c.globalAlpha = Math.min(1, t * 7, Math.max(0, (0.94 - t) * 6))
  b.rect(
    0,
    y - 6,
    390,
    92,
    b.gradient(y - 6, 92, ['rgba(247,255,240,.9)', 'rgba(88,231,255,.63)', 'rgba(15,182,255,0)'])
  )
  for (let i = 0; i <= 14; i++) {
    const xx = i * 30 - 10,
      yy = y + 5 * Math.sin(i + t * 13)
    b.oval(xx, yy + 3, 19, 10, '#cefaff')
    b.oval(xx, yy + 11, 19, 8, '#47dbf7')
    b.oval(xx, yy - 2, 15, 5, '#f8fff6')
    b.circle(xx + 5, yy - 10 - 12 * Math.sin(i * 3.7 + t * 6), 3, '#fff')
    if (i % 2 === 0) b.spark(xx, yy + 30 * Math.cos(i * 11 + t * 10), 6, '#fff29b', t * 3)
  }
  b.burst(x, y, 74, t, 'rgba(255,244,143,.44)', 15)
  const w = 87 + Math.sin(t * 3.5) * 43
  b.sprite('koi', x, y, w, w, -0.48 + 0.36 * Math.sin(t * 6))
  b.text('锦鲤冲浪！', 195, y + 40, 23, '#fff69d', { stroke: '#a44317', sw: 4.8, shadow: '#a44223' })
  c.restore()
}

function dock(a) {
  const { b, L, run: r, anim: fx } = a,
    t = a.sceneTime,
    c = b.c
  const rail = L.rail
  b.patch('deck', -3, rail, 396, 41, 0, 0.132)
  b.patch('deck', -3, rail + 40, 396, L.H - rail - 40, 0.132, 0.868)
  b.rect(0, rail + 38, 390, L.H - rail - 38, 'rgba(60,15,6,.21)')
  for (let i = 0; i < r.archers; i++) {
    const x = ARCHER_SPOTS[i] * 390,
      z = fx.shoot[i]
    const y = rail - 14 + 1.2 * Math.sin(t * 3.75 + i) + z * 19
    b.oval(x, rail + 7, 15, 5, 'rgba(66,28,14,.36)')
    b.sprite(
      'archer',
      x,
      y,
      44,
      46,
      (x - 195) * -0.00115 + (z > 0 ? Math.sin((z * PI) / 0.22) * 0.08 : 0),
      x > 195
    )
  }
  const angle = fx.gunDir * clamp(fx.load * 5, 0, 1)
  b.oval(195, rail + 14, 23, 6, 'rgba(66,28,14,.4)')
  c.save()
  c.translate(195, rail + 11)
  c.rotate(angle)
  b.sprite('tower', 0, -24 + fx.load * 31, 46, 54)
  c.restore()
}

function hud(a) {
  const { b, L, run: r, anim: fx } = a
  const y = L.top + 26
  const hp = r.hp / r.maxHp
  if (hp <= 0.25 && hp > 0) {
    b.rr(9, y - 22, 134, 45, 22, 'rgba(255,55,27,' + (0.47 + 0.23 * Math.cos(a.sceneTime * 6)) + ')')
  }
  b.rr(13, y - 18, 126, 37, 19, 'rgba(13,46,70,.91)', '#ffdf91', 1.7)
  const colors =
    hp > 0.48 ? ['#cfff91', '#5fdf68', '#18b369'] : hp > 0.25 ? ['#ffffa1', '#ffae31'] : ['#ffb6a8', '#ff413b']
  b.meter(42, y - 10, 88, 20, hp, colors, '#273248', '#132237')
  b.sprite(1, 29, y, 39, 39)
  b.text(r.hp + '/' + r.maxHp, 86, y + 0.5, 13.5, '#fffbe7', { stroke: '#26422f', sw: 2.6 })
  const w = r.port === 3 ? 104 : 107
  b.rr(151, y - 18, w, 36, 17, 'rgba(11,46,75,.93)', '#ffe9ae', 1.7)
  const wave = r.port === 3 ? '第 ' + r.wave + ' 波' : '第 ' + r.wave + ' / 5 波'
  b.text(wave, 151 + w * 0.5, y - 3, 15.5, '#fff5d8', { max: w - 10 })
  const progress = clamp(1 - (r.queue.length + r.foes.length) / r.total, 0, 1)
  b.rr(164, y + 9, w - 26, 4, 2, '#0a1e31')
  b.rr(164, y + 9, (w - 26) * progress, 4, 2, '#ffcf37')
  const big = r.foes.find((e) => e.type === 5 && e.hp > 0)
  if (big) {
    b.rr(61, y + 29, 268, 25, 12, '#381934', '#f6c876', 1.6)
    b.meter(67, y + 33, 256, 17, big.hp / big.max, ['#ffb589', '#ed4b37', '#b31f2e'], '#412739', '#3d1f24')
    b.text('独眼船长   ' + big.hp + ' / ' + big.max, 195, y + 42, 13, '#fff', { stroke: '#5c241d', sw: 2.6 })
  }
  const v = a.speed === 2
  const d = a.pressed === 'speed' ? 2 : 0
  a.hit('speed', 303, y, 54, 44, () => a.changeSpeed())
  b.bubble(279, y - 17 + d, 48, 33, v ? 'gold' : 'ocean', d ? 1 : 3, 16)
  b.text(a.speed + '×', 303, y + d, 16.5, v ? '#6c3316' : '#fff9e9', {
    stroke: v ? '#fff09e' : '#125286',
    sw: 2.6
  })
  round(a, 'pause', 356, y, 17, 'pause', () => a.pause())
  if (!big) {
    b.text(String(r.score).padStart(5, '0'), 21, y + 37, 17, '#fffae3', {
      align: 'left',
      stroke: '#20506b',
      sw: 3.3
    })
  }
  if (fx.streakTime > 0 && !fx.banner) {
    const s = fx.streakTime
    b.c.save()
    b.c.globalAlpha *= Math.min(1, s * 3.3)
    b.text(fx.streak + ' 连沉', 363, y + (big ? 74 : 44), 19 + Math.max(0, s - 1) * 22, '#ffe765', {
      align: 'right',
      stroke: '#883011',
      sw: 3.9
    })
    b.c.restore()
  }
}

function resource(a, x, y, icon, title, amount, active) {
  const b = a.b
  b.rr(x - 55, y - 20, 110, 43, 15, 'rgba(66,21,10,.56)')
  b.rr(x - 54, y - 23, 108, 43, 15, b.gradient(y - 23, 43, ['#643424', '#3b2019']), '#ffbd55', 1.75)
  b.rr(x - 51, y - 20, 102, 37, 13, null, 'rgba(51,13,9,.8)', 1)
  b.sprite(icon, x - 32, y - 2, 39, 35)
  b.text(title, x + 12, y - 12, 11, '#ffe4ae')
  b.text(amount, x + 12, y + 5, 18, active ? '#ffeb58' : '#fffcef', { stroke: '#371b12', sw: 2 })
}
function attention(a) {
  const { L, b, run: r, anim: fx } = a,
    t = a.sceneTime,
    c = b.c
  const i = r.focus
  const y = L.barY
  const happy = fx.cheer > 0,
    k = happy ? 'cheer' : i === 1 || i < 0 ? 'front' : 'king'
  const w = Math.min(88, L.barH * 0.97)
  if (i !== -1 && !happy) {
    const x = L.cx[i],
      x0 = i === 1 ? 195 : i === 0 ? 164 : 226
    const end = L.cardY + 53
    c.save()
    const grad = b.gradient(y, end - y, ['rgba(255,251,151,.94)', 'rgba(255,226,54,.49)', 'rgba(255,227,87,0)'])
    b.poly([x0 - 6, y - 2, x0 + 6, y - 2, x + 60, end, x - 60, end], grad)
    for (let j = 0; j < 6; j++) {
      const f = (j * 0.19 + t * 0.7) % 1
      const xx = mix(x0, x, f) + Math.sin(j * 4.1) * 32 * f,
        yy = mix(y, end, f)
      b.spark(xx, yy, 3 + f * 1.9, '#ffef7e', j)
    }
    c.restore()
  }
  const shake = fx.reject > 0 ? Math.sin(fx.reject * 63) * fx.reject * 12 : 0
  resource(a, 73 + shake, y, 0, '鲜鱼', r.fish, fx.work[0] > 0)
  resource(a, 317, y, 4, '弓手', r.archers + ' / ' + MAX_ARCHERS, r.full)
  b.oval(195, y + w * 0.44, w * 0.48, 6, 'rgba(54,20,8,.34)')
  b.sprite(
    a.cat(k),
    195,
    y - 3 + 1.4 * Math.sin(t * 3.8) - (happy ? 4 : 0),
    w + 3,
    w,
    happy ? 0.075 * Math.sin(t * 10) : 0,
    i === 0
  )
}
function focusGuide(r) {
  if (r.phase === 'ready') return 0
  if (r.stats.koi !== 0 || r.phase !== 'play') return -1
  if (!r.archers && r.fish >= r.hireCost && r.focus !== 1) return 1
  if ((r.marks & 3) === 3 && r.fish >= 2 && r.focus !== 2) return 2
  if (r.fish < 2 && r.focus !== 0) return 0
  if (r.fish >= r.hireCost && !(r.marks & 2) && r.focus !== 1) return 1
  return -1
}
function card(a, i) {
  const { b, L, run: r, anim: fx } = a,
    c = b.c,
    t = a.sceneTime
  const active = r.focus === i,
    pressed = a.pressed === 'job' + i,
    ready = r.phase === 'ready'
  const lit = (r.marks & (1 << i)) !== 0,
    guide = focusGuide(r),
    teach = guide === i
  const x = L.cx[i],
    y = L.cardY + (pressed ? 2 : 0) - (active ? 5 : 0),
    w = 115,
    h = L.cardH,
    left = x - w / 2
  const topH = h - 59,
    col = CARDS[i]
  const earned = fx.marks[i]
  if (r.active) a.hit('job' + i, x, L.cardY + h * 0.5 - 2, 124, h + 24, () => a.watch(i), true)
  if (active || teach) {
    const glow = 2 + 1.35 * Math.sin(t * 5.8)
    b.rr(left - 3 - glow, y - 3 - glow, w + 6 + glow * 2, h + 10 + glow * 2, 21, 'rgba(255,213,39,.44)')
  }
  b.rr(left, y + 6, w, h, 17, '#71350f', '#471d0e', 2.2)
  b.rr(left, y, w, h, 17, active ? '#ffca20' : '#fff5cc', active ? '#ffc613' : '#743711', 2.8)
  c.save()
  b.path(left + 3, y + 3, w - 6, h - 6, 14)
  c.clip()
  b.rect(left + 2, y + 1, w - 4, topH + 7, b.gradient(y, topH, col.slice(0, 3)))
  b.burst(x, y + topH * 0.69, 114, active ? t * 0.33 : 0.1, 'rgba(255,255,225,.18)', 14)
  if (!active) b.rect(left + 2, y + 1, w - 4, topH + 5, 'rgba(15,42,65,.12)')
  const jump = fx.work[i] > 0 ? Math.sin((fx.work[i] * PI) / 0.38) : 0
  const size = Math.min(107, topH * 0.979)
  const yy = y + topH * 0.56 + (active ? Math.sin(t * 8) * 2 - 4 * jump : 3 + Math.sin(t * 2.4 + i) * 1.3)
  const roll = active ? Math.sin(t * 7.3) * 0.045 : Math.sin(t * 1.6 + i) * 0.013
  b.oval(x, y + topH - 4, 43, 8, 'rgba(69,38,15,.25)')
  b.sprite(active ? AWAKE[i] : SLEEP[i], x, yy, size, size, roll)
  b.rect(
    left + 1,
    y + topH,
    w - 2,
    h - topH,
    b.gradient(y + topH, 59, active ? ['#fffccd', '#ffc72a'] : ['#fff9e4', '#ffe0a3'])
  )
  b.line(left + 1, y + topH, left + w - 1, y + topH, active ? '#ffcf1a' : col[3], 1.8)
  c.restore()
  if (active) b.rr(left + 1.5, y + 1.5, w - 3, h - 3, 14, null, '#fff9a0', 2)
  const grow = earned > 0 ? Math.sin((earned * PI) / 0.51) * 6 : 0
  if (lit) {
    b.sprite(2, left + 16, y + 15, 28 + grow, 28 + grow, 0.08 * Math.sin(t * 4))
    b.spark(left + 25, y + 6, 3 + 1.7 * Math.sin(t * 4), '#fff99a')
  } else {
    b.circle(left + 16, y + 16, 11.3, 'rgba(9,43,68,.58)', '#fffae3', 1.6)
    b.glyph('paw', left + 16, y + 16, 0.8, 'rgba(255,255,255,.89)')
  }
  if (!active) {
    for (let j = 0; j < 2; j++) {
      b.text('Z', x + 35 + j * 9, y + 27 - 12 * j + Math.sin(t * 2 + i) * 2, j ? 12 : 15, '#fffde5', {
        stroke: col[3],
        sw: 2.5
      })
    }
  }
  const job = i === 1 && r.full ? '齐射' : JOBS[i]
  b.text(job, x, y + topH + 15, 19.2, col[3], { max: 98 })
  const price = i === 0 ? '+' + r.yieldFish : '−' + r.cost(i)
  b.sprite(0, x - 14, y + topH + 36, 22, 17)
  b.text(price, x + 10, y + topH + 36, 15.5, i === 0 ? '#147852' : r.fish < r.cost(i) ? '#c43b21' : '#693720')
  b.meter(x - 43, y + h - 14, 86, 9, r.work[i], ['#faff8a', '#61dd3c', '#30ac51'], '#815438', '#663017')
  if (teach) {
    const tipY = y - 3 + Math.sin(t * 6) * 3.7
    const points = [
      x - 7,
      tipY - 17,
      x + 7,
      tipY - 17,
      x + 7,
      tipY - 9,
      x + 15,
      tipY - 9,
      x,
      tipY + 7,
      x - 15,
      tipY - 9,
      x - 7,
      tipY - 9
    ]
    b.oval(x, y + 6, 16, 3, 'rgba(8,17,39,.21)')
    b.poly(points, '#ff5930', '#6b261a', 4.3)
    b.poly(points, null, '#fff7ac', 2)
  } else if (active && guide < 0) {
    b.poly([x - 8, y - 9, x + 8, y - 9, x, y], '#fff89b', '#8a3b12', 1.8)
  }
}
function banner(a) {
  const { anim: fx, b, run: r, L } = a,
    c = b.c,
    t = a.sceneTime
  const v = fx.banner
  if (r.phase === 'ready') {
    const yy = L.seaTop + L.water * 0.66
    b.rr(64, yy - 32, 262, 67, 21, 'rgba(3,55,77,.76)', '#fff3b5', 1.6)
    b.text('先点左边的渔猫', 195, yy - 10, 21, '#fff39b', { stroke: '#24425c', sw: 3.3 })
    b.text('捞鱼  →  招弓手  →  开炮', 195, yy + 17, 14.5, '#fffefa')
    return
  }
  if (!v || r.surge) return
  const f = Math.min(ease(v.t / 0.17), clamp((v.life - v.t) / 0.28, 0, 1))
  if (f < 0.01) return
  const y = L.seaTop + L.water * (r.phase === 'clear' ? 0.43 : 0.27)
  c.save()
  c.globalAlpha *= f
  c.translate(195, y - (1 - f) * 10)
  c.scale(0.89 + 0.11 * f, 0.89 + 0.11 * f)
  const g = c.createLinearGradient(-172, 0, 172, 0)
  g.addColorStop(0, 'rgba(7,38,67,0)')
  g.addColorStop(0.3, 'rgba(7,38,67,.85)')
  g.addColorStop(0.7, 'rgba(7,38,67,.85)')
  g.addColorStop(1, 'rgba(7,38,67,0)')
  b.rect(-172, -32, 344, 67, g)
  b.text(v.title, 0, -8, 25, v.color, { stroke: '#542714', sw: 3.2 })
  b.text(v.sub, 0, 20, 13.5, '#fff')
  b.spark(-93, 0, 9, '#ffdd68', t)
  b.spark(93, 0, 9, '#ffdd68', t)
  c.restore()
}
function draw(a) {
  const { b, L, run: r, anim: fx } = a,
    c = b.c
  c.save()
  if (fx.shake > 0) c.translate(Math.sin(fx.shake * 138) * fx.shake * 10, 0)
  sea(a)
  const sorted = r.foes.slice().sort((p, q) => p.p - q.p)
  for (const e of sorted) if (e.hp > 0) drawShip(a, e)
  dock(a)
  for (const q of r.shots) shot(a, q)
  fx.draw(b, false)
  surge(a)
  c.restore()
  hud(a)
  attention(a)
  for (let i = 0; i < 3; i++) card(a, i)
  const yy = L.cardY + L.cardH + 7 + L.tipH * 0.5
  b.rr(17, yy - 14, 356, 28, 14, 'rgba(65,26,12,.63)')
  b.text(slogan(a), 195, yy + 0.5, 14.2, '#fff3c0', { max: 338, stroke: '#542308', sw: 2 })
  fx.draw(b, true)
  banner(a)
}
module.exports = { draw, focusGuide, slogan }
