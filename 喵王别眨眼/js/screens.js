'use strict'

const { PORTS, FOES, OUTFITS, WAVES, PERK, COLORS, FLEET_NAMES } = require('./content')
const { clamp } = require('./sim')
const { PI, TAU, INK, CREAM, NAVY, mix, ease } = require('./draw')
const BROWN = '#66341d',
  MUTED = '#8c5836'
const center = 195

function button(a, id, x, y, w, h, title, fn, palette = 'gold', size = 19, icon = null, enabled = true) {
  if (enabled) a.hit(id, x, y + 2, w + 4, h + 7, fn)
  a.b.button(x, y, w, h, title, enabled ? palette : 'dim', size, enabled && a.pressed === id, icon)
}
function round(a, id, x, y, r, icon, fn, palette = 'ocean') {
  a.hit(id, x, y, Math.max(42, 2 * r + 4), Math.max(42, 2 * r + 5), fn)
  a.b.roundButton(x, y, r, icon, palette, a.pressed === id)
}
function stars(b, x, y, n, size = 24, gap = 26, t = 1) {
  for (let i = 0; i < 3; i++) {
    const xx = x + (i - 1) * gap
    if (i >= n) {
      const points = []
      for (let k = 0; k < 10; k++) {
        const angle = (k * PI) / 5 - PI / 2,
          rad = (k % 2 ? 0.25 : 0.49) * size
        points.push(xx + Math.cos(angle) * rad, y + Math.sin(angle) * rad)
      }
      b.poly(points, 'rgba(113,65,33,.26)', 'rgba(88,48,27,.58)', 1.4)
    } else {
      const age = clamp((t - i * 0.15) / 0.3, 0, 1)
      const pop = ease(age) + 0.21 * Math.sin(PI * age)
      if (pop > 0.01) b.sprite(3, xx, y + 9 * (1 - age), size * pop, size * pop, (i - 1) * 0.13)
    }
  }
}
function sun(b, x, y, s, t) {
  const c = b.c
  c.save()
  c.globalAlpha *= 0.45 + 0.35 * Math.sin(t * 3.1)
  b.spark(x, y, s, '#ffffcb', 0.14 * Math.sin(t))
  c.restore()
}
function home(a) {
  const { b, L, profile: p } = a,
    c = b.c,
    t = a.time
  const h = L.H,
    top = L.top,
    span = L.span
  // Keep the illustration's faces at their native aspect ratio. Only the blank
  // sky and the deck extend into the status and gesture areas on tall displays.
  const navY = L.edge - clamp(span * 0.077, 49, 69)
  const cta = navY - clamp(span * 0.125, 82, 108)
  const width = clamp(390 + (span - 635) * 0.216, 390, 448)
  const naturalHeight = width * 1.423
  const crown = clamp(cta - 63 - naturalHeight * 0.485, top + 129, top + span * 0.261)
  const imageX = (390 - width) * 0.5,
    midY = crown - 0.06 * naturalHeight
  const endY = midY + naturalHeight * 0.684
  b.patch('cover', imageX, 0, width, midY + 0.6, 0, 0.186)
  b.patch('cover', imageX, midY, width, naturalHeight * 0.684 + 0.6, 0.186, 0.684)
  if (endY < h) b.patch('cover', imageX, endY, width, h - endY, 0.87, 0.13)
  b.rect(
    0,
    cta - 92,
    390,
    h - cta + 92,
    b.gradient(cta - 92, h - cta + 92, ['rgba(70,15,0,0)', 'rgba(104,34,4,.14)', 'rgba(56,18,10,.52)'])
  )
  // Glints match the existing metal and ocean highlights in the painting.
  sun(b, 195 + width * 0.32, midY + naturalHeight * 0.137, 10, t)
  sun(b, 195 - width * 0.109, midY + naturalHeight * 0.139, 8, t + 3.4)
  for (let i = 0; i < 14; i++) {
    const x = (i * 79 + 7) % 390,
      y = midY + naturalHeight * (0.29 + (0.23 * ((i * 7) % 13)) / 13)
    if (x > 82 && x < 310) continue
    const blink = Math.max(0, Math.sin(t * 2.8 + i * 3.44))
    if (blink > 0.2) b.spark(x, y, (1 + blink * 3) * blink, '#fffdec')
  }
  const titleW = clamp((crown - top - 4) * 2.45, 282, 351)
  const titleY = crown - titleW * 0.173 - 4 + 2.4 * Math.sin(t * 1.9)
  b.sprite('logo', 195, titleY, titleW, titleW * 0.36, -0.025)
  sun(b, 195 + titleW * 0.2, titleY - titleW * 0.11, 9, t + 1.5)
  sun(b, 195 - titleW * 0.31, titleY - titleW * 0.064, 6, t + 2.6)
  round(a, 'settings', 27, top + 25, 17, 'gear', () => a.open('settings'), 'ocean')
  const current = a.saved ? a.saved.port : p.selected
  const title = a.saved
    ? PORTS[current].name + '  ·  第 ' + a.saved.wave + ' 波'
    : current === 3
      ? '无尽远航'
      : '第 ' + (current + 1) + ' 关  ·  ' + PORTS[current].name
  const y = cta - 49
  b.rr(115, y - 14, 160, 29, 15, 'rgba(19,38,55,.93)', '#ffde91', 1.8)
  b.text(title, 195, y + 1, 14.5, '#fff2bf', { max: 145 })
  const held = a.pressed === 'start',
    bob = 1.4 * Math.sin(t * 3.1)
  const yy = cta + bob + (held ? 3 : 0)
  a.hit('start', 195, cta + 3, 266, 75, () => a.start())
  b.rr(60, yy - 31, 270, 71, 35, 'rgba(70,20,5,.36)')
  b.rr(63, yy - 34, 264, 70, 35, '#ad4c14', '#5b2413', 3.7)
  b.rr(63, yy - 36, 264, 66, 33, b.gradient(yy - 36, 66, ['#fff7ad', '#ffc12c', '#ed7c16']), '#773218', 2.7)
  b.rr(67, yy - 33, 256, 60, 30, null, '#fff8b3', 2)
  b.rr(
    71,
    yy - 29,
    248,
    53,
    27,
    b.gradient(yy - 29, 53, [
      [0, '#ff9780'],
      [0.42, '#ff583e'],
      [1, '#ca211e']
    ]),
    '#87201a',
    2
  )
  b.rr(78, yy - 26, 234, 46, 25, null, 'rgba(255,224,128,.36)', 1.3)
  b.glyph('paw', 106, yy - 3, 1.41, '#ffdf85')
  b.glyph('next', 281, yy - 2, 1.18, '#ffe79d')
  b.text(a.saved ? '继续守岛' : '开始守岛', 195, yy - 1, 30, '#fffce6', {
    stroke: '#8a2117',
    sw: 4.2,
    shadow: '#7e1913',
    drop: 3
  })
  sun(b, 87, yy - 25, 9, t + 2)
  sun(b, 307, yy + 17, 7, t - 1.2)
  const nav = [
    ['map', '航海图', 12],
    ['guide', '怎么玩', 13],
    ['badges', '收藏', 14]
  ]
  nav.forEach((v, i) => {
    const x = 195 + (i - 1) * 104,
      y = navY + (a.pressed === v[0] ? 3 : 0)
    a.hit(v[0], x, y, 86, 77, () => a.open(v[0]))
    b.oval(x, y + 9, 29, 7, 'rgba(57,22,6,.34)')
    b.sprite(v[2], x, y - 9 + Math.sin(t * 2 + i) * 1.1, 51, 51, (i - 1) * 0.055)
    b.text(v[1], x, y + 25, 16.5, '#fff8da', { stroke: '#552510', sw: 4.7, shadow: '#542313' })
    if (i === 2 && a.hasNewBadges()) {
      b.circle(x + 22, y - 29, 6.2, '#ff4f3d', '#fff6cf', 1.6)
      b.spark(x + 21, y - 30, 3, '#ffffaa')
    }
  })
}

function curtain(a, strong = false) {
  const { b, L } = a
  b.rect(0, 0, 390, L.H, strong ? 'rgba(4,21,45,.72)' : 'rgba(5,25,45,.59)')
}
function panel(a, title, height, ribbonW = 186, canExit = true) {
  const { b, L } = a,
    y = L.center - height * 0.5
  b.panel(19, y, 352, height)
  b.ribbon(195, y + 5, ribbonW, title)
  if (canExit) round(a, 'close', 348, y + 14, 16, 'close', () => a.close(), 'tomato')
  return y
}

function map(a) {
  const { b, profile: p } = a,
    y = panel(a, '选择航线', 515)
  b.text('守住海港，解锁下一段航线', 195, y + 47, 15, MUTED)
  PORTS.forEach((port, i) => {
    const yy = y + 71 + i * 99,
      locked = !a.unlocked(i),
      sel = a.saved ? a.saved.port === i : p.selected === i
    const x = 36,
      w = 318,
      h = 86
    const id = 'map' + i,
      d = yy + (a.pressed === id ? 2 : 0)
    a.hit(id, 195, yy + 43, w, h + 4, () => a.selectPort(i))
    b.rr(x, d + 4, w, h, 16, '#b97033', '#884b23', 1.6)
    const c = b.c
    c.save()
    b.path(x, d, w, h, 16)
    c.clip()
    b.patch(i === 3 ? 'bay' : port.sea, x, d, w, h, 0.02, 0.39)
    b.rect(x, d, w, h, b.gradient(d, h, ['rgba(8,31,59,.36)', 'rgba(9,24,49,.85)']))
    if (i === 3) b.rect(x, d, w, h, 'rgba(60,25,100,.52)')
    b.sprite(i === 3 ? 'koi' : 'ship' + [0, 1, 5][i], x + 42, d + 42, 62, 66)
    if (locked) b.rect(x, d, w, h, 'rgba(26,34,58,.57)')
    c.restore()
    b.rr(x, d, w, h, 16, null, sel ? '#ffb10b' : '#905321', sel ? 3 : 1.8)
    if (sel) b.rr(x + 2, d + 2, w - 4, h - 4, 14, null, '#fff7a5', 1.7)
    b.text(port.name, 119, d + 23, 20, '#fff9de', { align: 'left', stroke: NAVY })
    b.text(port.label, 221, d + 24, 13, '#ffe696', { stroke: NAVY, sw: 2.5 })
    if (i < 3 && !locked) stars(b, 289, d + 23, p.stars[i], 19, 20)
    if (locked) b.glyph('lock', 320, d + 26, 0.92, '#fff6d4')
    const sub = locked
      ? i === 3
        ? '通过晴风港后解锁'
        : '通过' + PORTS[i - 1].name + '后解锁'
      : i === 3
        ? '最佳航程  第 ' + p.bestWave + ' 波'
        : p.best[i]
          ? '最高分  ' + p.best[i]
          : '尚未通关'
    b.text(sub, 119, d + 46, 12.5, '#fff', { align: 'left' })
    const tip = ['三岗轮换，召唤锦鲤', '涨潮时敌船会加速', '鼠群结伴，船长会增援', '每五波换海，敌船持续增强'][
      i
    ]
    b.text(tip, 119, d + 66, 12.5, '#c3f2ff', { align: 'left', max: 206 })
    if (!locked) b.glyph('next', 331, d + 53, 0.72, '#ffefa4')
  })
  b.text('通关  ·  保留一半城防  ·  召唤 5 次锦鲤', 195, y + 483, 13, BROWN, { max: 304 })
}

function guide(a) {
  const { b } = a,
    y = panel(a, '守岛手册', 523)
  const tab = a.tab
  button(
    a,
    'rules',
    121,
    y + 58,
    134,
    34,
    '玩法',
    () => {
      a.tab = 0
    },
    tab === 0 ? 'ocean' : 'sand',
    16
  )
  button(
    a,
    'foes',
    269,
    y + 58,
    134,
    34,
    '鼠船图鉴',
    () => {
      a.tab = 1
    },
    tab === 1 ? 'ocean' : 'sand',
    16
  )
  if (tab === 0) {
    b.text('点谁，谁开工！松手也会继续。', 195, y + 109, 17, '#993715')
    const entries = [
      ['catch', '捞鱼', '每次捞 3 条鱼。没鱼会自动回到这里。'],
      ['hire', '招弓手', '花 4 条鱼招一只，弓手会一直射箭。', '招满 6 只后，点这里就能齐射。'],
      ['gun', '开炮', '花 2 条鱼轰一片，铁甲船最怕它。'],
      ['koi', '锦鲤冲浪', '每个岗位各完成一次工作，', '集齐三枚爪印，锦鲤会击退全场。']
    ]
    entries.forEach((line, i) => {
      const yy = y + [162, 247, 333, 419][i]
      b.rr(37, yy - 36, 316, 76, 13, 'rgba(255,251,229,.74)', '#e9b86c', 1.3)
      b.sprite(line[0], 76, yy + 1, 63, 63)
      b.text(line[1], 116, yy - 17, 16, BROWN, { align: 'left' })
      b.text(line[2], 116, yy + (line[3] ? 6 : 11), 13.3, MUTED, { align: 'left', max: 226 })
      if (line[3]) b.text(line[3], 116, yy + 24, 13.3, MUTED, { align: 'left', max: 226 })
    })
    b.text('随时换岗，进度保留。守过五波就过关！', 195, y + 486, 14, '#853119', { max: 300 })
  } else {
    FOES.forEach((e, i) => {
      const yy = y + 125 + i * 65
      b.sprite('ship' + i, 72, yy, 53, 54)
      b.text(e.name, 113, yy - 11, 16, BROWN, { align: 'left' })
      b.text(e.tip, 113, yy + 11, 13, MUTED, { align: 'left', max: 230 })
      if (i < 5) b.line(105, yy + 32, 338, yy + 32, '#e7b970', 1)
    })
    b.text('点鼠船可集中火力，再点一次取消。', 195, y + 485, 13.5, '#873c1d')
  }
}
function badges(a) {
  const { b, profile: p } = a,
    list = a.badges(),
    top = panel(a, '喵王收藏', 545),
    y = top + 43
  button(
    a,
    'medals',
    121,
    top + 58,
    134,
    34,
    '勋章',
    () => {
      a.tab = 0
    },
    a.tab === 0 ? 'ocean' : 'sand',
    16
  )
  button(
    a,
    'looks',
    269,
    top + 58,
    134,
    34,
    '换装',
    () => {
      a.tab = 1
    },
    a.tab === 1 ? 'ocean' : 'sand',
    16
  )
  if (a.tab === 1) {
    b.text('已收集 ' + a.stars + ' / 9 颗星', 195, top + 108, 16, BROWN)
    OUTFITS.forEach((o, i) => {
      const yy = top + 133 + i * 116,
        available = a.stars >= o.stars,
        selected = p.outfit === i
      a.hit('outfit' + i, 195, yy + 50, 310, 104, () => a.wear(i))
      b.rr(
        39,
        yy,
        312,
        103,
        15,
        selected ? '#fff6c4' : '#fff9e2',
        selected ? '#ff9d13' : '#d39447',
        selected ? 2.8 : 1.5
      )
      b.circle(91, yy + 52, 41, ['#fed573', '#a9eaf3', '#d5c0ff'][i])
      b.c.save()
      if (!available) b.c.globalAlpha *= 0.7
      b.sprite(o.prefix + (selected ? 'cheer' : 'king'), 91, yy + 50 + 2 * Math.sin(a.time * 2.9 + i), 88, 90)
      b.c.restore()
      b.text(o.name, 147, yy + 32, 18, BROWN, { align: 'left' })
      if (available) {
        b.text(selected ? '穿戴中' : '已解锁', 147, yy + 69, 14, selected ? '#187865' : MUTED, {
          align: 'left'
        })
        if (selected) {
          b.circle(299, yy + 53, 16, '#19af83', '#147157', 1.5)
          b.glyph('check', 299, yy + 53, 1)
        } else b.button(294, yy + 49, 76, 37, '穿上', 'gold', 16, a.pressed === 'outfit' + i)
      } else {
        b.text('累计 ' + o.stars + ' 颗星解锁', 147, yy + 69, 14, MUTED, { align: 'left' })
        b.glyph('lock', 307, yy + 51, 1.22, '#ae7b3e')
      }
    })
    b.text('每关最多获得三颗星，造型不影响战力', 195, top + 505, 13.5, BROWN)
    return
  }
  b.text('已获得 ' + list.filter((v) => v[3]).length + ' / ' + list.length + ' 枚', 195, y + 59, 16, '#963714')
  list.forEach((item, i) => {
    const yy = y + 76 + Math.floor(i / 2) * 109,
      x = i % 2 ? 273 : 117
    b.rr(x - 71, yy, 142, 99, 15, item[3] ? '#fff9d9' : '#edcf9d', item[3] ? '#eea740' : '#d1a36b', 1.6)
    b.c.save()
    if (!item[3]) b.c.globalAlpha = 0.46
    if (item[3]) b.burst(x, yy + 27, 24, a.time * 0.2, 'rgba(255,184,14,.3)', 10)
    b.sprite(item[0], x, yy + 27, 45, 43)
    b.c.restore()
    if (!item[3]) b.glyph('lock', x + 23, yy + 28, 0.68, '#875a36')
    b.text(item[1], x, yy + 61, 16, BROWN)
    b.text(item[2], x, yy + 83, 12, MUTED, { max: 132 })
  })
  b.text('累计击沉 ' + p.sinks + ' 艘    ·    通关 ' + p.wins + ' 次', 195, y + 429, 15, BROWN)
  b.text('最佳连沉 ' + p.combo + ' 艘    ·    召唤锦鲤 ' + p.koi + ' 次', 195, y + 460, 14, MUTED)
}

function toggles(a, y, compact) {
  const b = a.b
  const opts = [
    ['music', '音乐'],
    ['fx', '音效'],
    ['vibrate', '振动']
  ]
  opts.forEach(([key, title], i) => {
    const x = 93 + i * 102,
      val = a.profile[key]
    b.text(title, x, y, 15, BROWN)
    button(a, 'toggle' + i, x, y + 33, 77, 31, val ? '开' : '关', () => a.toggle(key), val ? 'sea' : 'sand', 15)
  })
}
function settings(a) {
  const { b } = a,
    y = panel(a, '航行设置', 243)
  toggles(a, y + 65)
  b.text('游戏进度自动保存在本机', 195, y + 150, 14, MUTED)
  button(a, 'done', 195, y + 193, 163, 40, '好 的', () => a.close(), 'ocean')
}

function pause(a) {
  const { b, run: r } = a
  const all = Object.keys(r.mods),
    y = panel(a, '已暂停', 458)
  b.text(PORTS[r.port].name + '   ·   第 ' + r.wave + ' 波', 195, y + 48, 18, BROWN)
  b.text(
    '积分 ' + r.score + '     击沉 ' + r.stats.sinks + '     锦鲤 ' + r.stats.koi,
    195,
    y + 78,
    14.5,
    MUTED
  )
  b.rr(41, y + 102, 308, 61, 12, '#f2ca89', '#d29750', 1.6)
  if (!all.length) b.text('每波结束，可从三项补给中选一项', 195, y + 133, 14, MUTED)
  else {
    const pages = Math.ceil(all.length / 6)
    if (pages > 1) {
      round(
        a,
        'prevPerk',
        61,
        y + 132,
        13,
        'prev',
        () => {
          a.perkPage = (a.perkPage + pages - 1) % pages
        },
        'sand'
      )
      round(
        a,
        'nextPerk',
        329,
        y + 132,
        13,
        'next',
        () => {
          a.perkPage = (a.perkPage + 1) % pages
        },
        'sand'
      )
    }
    const current = all
      .slice()
      .reverse()
      .slice(a.perkPage * 6, a.perkPage * 6 + 6)
    const n = current.length,
      space = clamp((pages > 1 ? 224 : 276) / n, 34, 43)
    current.forEach((id, i) => {
      const x = 195 + (i - (n - 1) * 0.5) * space
      b.sprite(PERK[id].icon, x, y + 130, 34)
      if (r.mods[id] > 1) b.text('×' + r.mods[id], x + 7, y + 146, 11, '#fff6dc', { stroke: INK, sw: 2.6 })
      a.hit('mod' + i, x, y + 133, space, 56, () => a.message(PERK[id].name + ' · ' + PERK[id].detail))
    })
  }
  toggles(a, y + 195, true)
  button(a, 'resume', 195, y + 294, 241, 52, '继续守岛', () => a.close(), 'gold', 23)
  button(a, 'again', 121, y + 367, 135, 42, '重新开始', () => a.open('restart'), 'tomato', 17)
  button(a, 'home', 269, y + 367, 135, 42, '保存回首页', () => a.home(true), 'ocean', 17)
  b.text(all.length ? '点击补给图标查看效果' : '暂停时不会消耗资源', 195, y + 419, 13, MUTED)
}
function confirm(a) {
  const b = a.b,
    restart = a.modal === 'restart'
  const y = panel(a, restart ? '重新开始？' : '更换航线？', 227)
  b.text(
    restart ? '这局将从第一波重新开始。' : '将前往' + PORTS[a.pendingPort].name + '，',
    195,
    y + 67,
    17,
    BROWN
  )
  b.text('当前守岛进度会被替换。', 195, y + 103, 15, MUTED)
  button(a, 'cancel', 122, y + 165, 130, 44, '再想想', () => a.close(), 'sand', 17)
  button(a, 'yes', 268, y + 165, 130, 44, restart ? '重新开始' : '确认更换', () => a.confirm(), 'tomato', 17)
}
function modal(a) {
  a.controls = []
  curtain(a)
  const set = { map, guide, settings, badges, pause, restart: confirm, change: confirm }
  if (set[a.modal]) set[a.modal](a)
}
function draft(a) {
  const { b, L, run: r } = a,
    c = b.c
  curtain(a, true)
  const y = L.center - 259,
    next = r.round % WAVES
  b.sprite(a.cat('cheer'), 195, y + 8, 97, 97)
  b.ribbon(195, y + 51, 204, '挑一份补给', 23)
  b.text('下一波  ·  ' + FLEET_NAMES[next], 195, y + 95, 16, '#ffecb0', { stroke: NAVY })
  const labels = ['后勤', '弓手', '火炮', '守护']
  r.options.forEach((id, i) => {
    const p = PERK[id],
      yy = y + 124 + 112 * i,
      z = clamp((a.phaseAge - i * 0.065) / 0.21, 0, 1)
    if (z <= 0) return
    const key = 'pick' + i,
      off = a.pressed === key ? 2 : 0
    if (a.phaseAge > 0.29) a.hit(key, 195, yy + 46, 330, 103, () => a.choose(id))
    c.save()
    c.globalAlpha *= ease(z)
    c.translate((1 - ease(z)) * 36, off)
    b.rr(29, yy + 5, 332, 96, 18, '#9a5329', '#3f241c', 2.6)
    b.rr(29, yy, 332, 96, 18, b.gradient(yy, 96, ['#fff9df', '#ffecbd', '#ffdc91']), '#a45120', 2.4)
    b.rr(32, yy + 3, 326, 90, 16, null, '#fff7cd', 2)
    b.circle(77, yy + 47, 35, 'rgba(255,248,218,.96)', '#edb95b', 1.6)
    b.burst(77, yy + 47, 32, a.time * 0.2, 'rgba(255,187,26,.25)', 11)
    b.sprite(p.icon, 77, yy + 47, 57, 59)
    b.text(p.name, 122, yy + 29, 19.5, BROWN, { align: 'left', max: 150 })
    const cap = labels[p.group]
    b.rr(290, yy + 16, 51, 23, 11, COLORS[p.group])
    b.text(cap, 315.5, yy + 28, 13, '#fffef1')
    b.text(p.detail, 122, yy + 63, 14.2, '#774524', { align: 'left', max: 222 })
    c.restore()
  })
  button(
    a,
    'reroll',
    195,
    y + 488,
    175,
    42,
    r.rerolled ? '已换过一批' : '免费换一批',
    () => a.reroll(),
    'ocean',
    17,
    null,
    !r.rerolled
  )
}
function result(a) {
  const { b, L, run: r } = a
  const won = r.phase === 'won',
    endless = r.port === 3,
    t = a.phaseAge
  curtain(a, true)
  const y = L.center - 211
  if (won) {
    b.burst(195, y + 36, 297, a.time * 0.25, 'rgba(255,207,58,.105)', 17)
    for (let i = 0; i < 24; i++) {
      const x = (47 * i + 22) % 390,
        yy = ((i * 91 + 108 * a.time) % (L.H + 52)) - 22
      b.spark(x, yy, 3 + (i % 4), i % 2 ? '#ffe596' : '#ffd455', i + a.time)
    }
  }
  b.panel(24, y, 342, 438)
  b.sprite(won ? a.cat('cheer') : endless ? a.cat('front') : 'ship5', 195, y - 30, 127, 120)
  b.ribbon(195, y + 19, 215, won ? '守岛成功！' : endless ? '远航归来' : '鼠船闯进来啦', 23)
  if (won) {
    stars(b, 195, y + 80, r.starCount, 50, 53, t)
    const hint =
      r.starCount === 3
        ? '三星通关！'
        : r.hp < r.maxHp * 0.5
          ? '再保住一半城防，就能多拿一颗星'
          : '累计召唤 5 次锦鲤，再拿一颗星'
    b.text(a.unlockText || hint, 195, y + 122, 14, '#94451f', { max: 288 })
  } else {
    b.text(PORTS[r.port].name + ' · 第 ' + r.wave + ' 波', 195, y + 72, 21, BROWN)
    const tip =
      r.archers < 4
        ? '尽早招弓手，他们会一直射箭'
        : r.stats.koi < 4
          ? '三个岗位轮流开工，召唤锦鲤'
          : r.round === 5
            ? '用弓手齐射猛攻独眼船长'
            : '盯紧炮手，专打密集的铁甲船'
    b.text(tip, 195, y + 108, 14.5, '#94451f', { max: 295 })
  }
  b.rr(46, y + 143, 298, 114, 16, 'rgba(255,250,226,.95)', '#e4ae62', 1.5)
  b.text('本局得分', 67, y + 170, 14, BROWN, { align: 'left' })
  b.text(Math.round(r.score * ease(t / 0.7)), 315, y + 171, 25, '#c7411c', { align: 'right' })
  b.line(62, y + 195, 327, y + 195, '#e7c58b', 1.1)
  ;[
    ['击沉', r.stats.sinks],
    ['最高连沉', r.stats.combo],
    ['锦鲤', r.stats.koi]
  ].forEach(([label, n], i) => {
    const x = 100 + 95 * i
    b.text(n, x, y + 218, 19, BROWN)
    b.text(label, x, y + 241, 12.5, MUTED)
  })
  const best = a.profile.best[r.port]
  b.text(
    a.newOutfit
      ? '新造型「' + a.newOutfit + '」已加入收藏'
      : a.newRecord
        ? '新纪录！'
        : '本航线最高分  ' + best,
    195,
    y + 279,
    15,
    '#94451f'
  )
  const next = won && r.port < 2
  button(
    a,
    'next',
    195,
    y + 325,
    242,
    50,
    next ? '前往' + PORTS[r.port + 1].name : '再来一局',
    () => a.begin(next ? r.port + 1 : r.port),
    'gold',
    21
  )
  button(a, 'back', 195, y + 392, 164, 39, '回到首页', () => a.home(false), 'ocean', 17)
  if (t < 0.4) a.controls = []
}
function toast(a) {
  const { b, L } = a,
    t = a.toast
  if (!t || t.left <= 0) return
  const y = a.modal ? L.edge - 31 : L.top + 88
  const c = b.c
  c.save()
  c.globalAlpha *= Math.min(1, t.left * 5)
  const w = clamp(33 + t.text.length * 15.5, 130, 355)
  b.rr(195 - w * 0.5, y - 18, w, 36, 18, 'rgba(12,36,52,.94)', '#ffda87', 1.3)
  b.text(t.text, 195, y, 14.8, '#ffefcb', { max: w - 26 })
  c.restore()
}

module.exports = { home, modal, draft, result, toast, button, round, stars }
