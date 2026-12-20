'use strict'

const { ARCHER_SPOTS, FLEET_NAMES } = require('./content')
const { clamp } = require('./sim')
const { TAU, NAVY, mix, ease } = require('./draw')
const rand = (a, b) => a + Math.random() * (b - a)
const COLORS = ['#fffcdb', '#ffdb43', '#ff8431', '#ee5633']
const WATER = ['#ffffff', '#dcfbff', '#5bdeff', '#98fff4']
class Effects {
  constructor() {
    this.items = []
    this.icons = []
    this.banner = null
    this.note = null
    this.flash = this.shake = this.cheer = this.load = this.reject = 0
    this.work = [0, 0, 0]
    this.marks = [0, 0, 0]
    this.shoot = ARCHER_SPOTS.map(() => 0)
    this.hits = {}
    this.streak = 0
    this.streakTime = 0
    this.gunDir = 0
  }
  label(msg, x, y, color = '#fff8e4', size = 16, life = 0.78, vy = 35, edge = '#56261d') {
    const item = { kind: 'text', msg, x, y, color, size, life, t: 0, vy, edge }
    this.items.push(item)
    return item
  }
  call(title, sub, life = 1.4, color = '#ffef9f') {
    this.banner = { title, sub, life, t: 0, color }
  }
  hint(text, life = 1.65) {
    this.note = { text, t: 0, life }
  }
  splash(x, y, size, hot = false) {
    const colors = hot ? COLORS : WATER
    const n = Math.round((hot ? 17 : 10) * size)
    for (let j = 0; j < n; j++) {
      const dir = rand(0, TAU),
        power = rand(46, 135) * Math.sqrt(size)
      this.items.push({
        kind: 'piece',
        x,
        y,
        t: 0,
        life: rand(0.29, 0.6),
        vx: Math.cos(dir) * power,
        vy: Math.sin(dir) * power - 62,
        gravity: 260,
        r: rand(2, 5) * Math.sqrt(size),
        color: colors[j % colors.length],
        spark: hot && j % 3 === 0
      })
    }
    this.items.push({ kind: 'ring', x, y, r: 38 * size, t: 0, hot, life: hot ? 0.39 : 0.51 })
  }
  fly(icon, x, y, tx, ty, size, duration = 0.55) {
    this.icons.push({ icon, x, y, tx, ty, size, duration, t: 0 })
  }
  receive(a, e) {
    const r = a.run,
      L = a.L,
      at = (x, p) => L.pos(x, p)
    const snd = (key) => a.sound(key)
    if (e.type === 'focus') {
      snd('tap')
      this.note = null
    } else if (e.type === 'aim') {
      snd('tap')
      this.hint(e.id ? '已集火，再点一次取消' : '已恢复自动瞄准', 1.4)
    } else if (e.type === 'need') {
      snd('wrong')
      this.reject = 0.36
      this.hint('还差 ' + e.missing + ' 条鱼，先点左边捞鱼', 1.6)
    } else if (e.type === 'auto') {
      this.hint('鱼不够啦，自动去捞鱼', 1.5)
    } else if (e.type === 'work') {
      const x = L.cx[e.i],
        y = L.cardY
      this.work[e.i] = 0.38
      if (e.i === 0) {
        if (e.n === 0) return
        this.fly(0, x, y + 49, 63, L.barY, 29, 0.52)
        this.label('+' + e.n, 103, L.barY - 16, '#fff2a2', 18, 0.68, 26)
        snd('catch')
      } else if (e.i === 1) {
        if (e.volley) {
          snd('volley')
          this.label('齐射！', 195, L.rail - 56, '#fff3b1', 19, 0.67, 42)
        } else {
          this.fly('archer', x, y + 37, ARCHER_SPOTS[r.archers - 1] * 390, L.rail - 21, 38)
          snd('hire')
          this.label('弓手 +1', 293, L.barY - 19, '#ffef90', 16, 0.7, 26)
        }
      }
    } else if (e.type === 'mark') {
      this.marks[e.i] = 0.51
    } else if (e.type === 'wave') {
      if (r.wave !== 1) this.call('第 ' + r.wave + ' 波', FLEET_NAMES[r.round - 1], 1.42)
    } else if (e.type === 'rage') {
      this.call('船长发怒！', '小心连续炮击', 1.35, '#ffd59a')
      snd('warn')
      a.vibrate()
    } else if (e.type === 'tide') {
      this.call('涨潮啦！', '敌船加速', 1.16, '#d1fffe')
      snd('warn')
    } else if (e.type === 'spawn') {
      const [x, y] = at(e.x, e.p)
      if (r.phase !== 'ready') this.splash(x, y, 0.44)
    } else if (e.type === 'surge') {
      snd('koi')
      a.vibrate(true)
      this.cheer = 1.12
      this.hint('三枚爪印集齐！锦鲤冲浪！', 1.4)
      this.shake = Math.max(this.shake, 0.17)
    } else if (e.type === 'heal') {
      this.label('+' + e.n, 95, L.top + 47, '#c9ff91', 17, 0.88, 26, '#225236')
      snd('heal')
    } else if (e.type === 'fire') {
      const [x, y] = at(e.x, e.p)
      this.load = 0.27
      this.gunDir = Math.atan2(x - 195, Math.max(20, L.rail - y))
      this.splash(195 + 28 * Math.sin(this.gunDir), L.rail - 32, 0.62, true)
      snd('cannon')
    } else if (e.type === 'arrow') {
      this.shoot[e.j] = 0.22
      if (e.j === 0 && !e.volley) snd('arrow')
    } else if (e.type === 'hostile') {
      const [x, y] = at(e.x, e.p)
      this.splash(x, y + 22, 0.6, true)
      snd('warn')
    } else if (e.type === 'hit') {
      const [x, y] = at(e.x, e.p)
      this.hits[e.id] = 0.16
      // One legible number for a packet of arrows landing on the same hull.
      const arrows = e.kind === 'arrow' || e.kind === 'volley'
      const old = arrows && this.items.find((v) => v.boat === e.id && v.t <= 0.16)
      if (old) {
        old.total += e.n
        old.critical = old.critical || e.crit
        old.msg = (old.critical ? '暴击 ' : '') + old.total
        old.size = old.critical ? 18 : 15
        if (old.critical) old.color = '#ffe130'
      } else {
        const large = e.kind === 'ball' || e.crit
        const item = this.label(
          (e.crit ? '暴击 ' : '') + e.n,
          x + (arrows ? -12 : 11),
          y - 12,
          large ? '#ffe130' : '#fff',
          large ? 18 : 13,
          0.5,
          31,
          large ? '#a2320b' : NAVY
        )
        if (arrows) {
          item.boat = e.id
          item.critical = e.crit
          item.total = e.n
        }
      }
      if (e.kind === 'wave') this.splash(x, y, 0.95)
    } else if (e.type === 'boom') {
      const [x, y] = at(e.x, e.p)
      this.splash(x, y, 1.3, true)
      this.splash(x, y, 1.18)
      this.shake = Math.max(this.shake, 0.105)
      snd('boom')
    } else if (e.type === 'sink') {
      const [x, y] = at(e.x, e.p)
      this.splash(x, y, e.enemy === 5 ? 1.93 : 1.06)
      this.items.push({ kind: 'sink', x, y, ship: e.enemy, sign: x > 195 ? 1 : -1, t: 0, life: 0.4 })
      if (e.enemy === 4) {
        this.fly(0, x, y, 74, L.barY, 35, 0.66)
        this.label('宝箱 +6 鱼', x, y - 21, '#ffff9f', 17, 0.84, 39)
        snd('loot')
      } else snd('sink')
      if (e.enemy === 5) {
        this.shake = 0.29
        this.splash(x, y, 2, true)
        a.vibrate(true)
      }
      if (e.streak > 1) {
        this.streak = e.streak
        this.streakTime = 1.21
      }
    } else if (e.type === 'gift') {
      this.label('战利品 +3', 84, L.barY - 27, '#ffefa3', 14, 0.71, 24)
    } else if (e.type === 'ram') {
      this.splash(e.x * 390, L.rail - 18, 0.85)
    } else if (e.type === 'hurt') {
      this.flash = 0.42
      this.shake = 0.26
      this.label('−' + e.n, 82, L.top + 58, '#ffefb0', 22, 0.92, 29, '#ad2314')
      snd('hurt')
      a.vibrate(true)
    } else if (e.type === 'clear') {
      this.call('守住了！', '第 ' + r.wave + ' 波  ·  清场', 1.07)
      this.cheer = 1.15
      snd('clear')
    } else if (e.type === 'draft') {
      this.banner = null
      this.note = null
      snd('deal')
    } else if (e.type === 'won' || e.type === 'lost') {
      this.banner = null
      this.note = null
      snd(e.type)
      a.vibrate(true)
    }
    if (this.items.length > 210) this.items.splice(0, this.items.length - 210)
  }
  step(dt) {
    for (const k of ['shake', 'flash', 'cheer', 'load', 'reject', 'streakTime'])
      this[k] = Math.max(0, this[k] - dt)
    for (const arr of [this.work, this.marks, this.shoot])
      for (let i = 0; i < arr.length; i++) arr[i] = Math.max(0, arr[i] - dt)
    for (const k in this.hits) {
      this.hits[k] -= dt
      if (this.hits[k] <= 0) delete this.hits[k]
    }
    for (const k of ['banner', 'note']) if (this[k] && (this[k].t += dt) > this[k].life) this[k] = null
    this.items = this.items.filter((v) => (v.t += dt) < v.life)
    this.icons = this.icons.filter((v) => (v.t += dt) < v.duration)
  }
  draw(b, front) {
    const c = b.c
    for (const obj of this.items) {
      const f = obj.t / obj.life,
        t = obj.t
      if ((obj.kind === 'text') !== front) continue
      c.save()
      c.globalAlpha *= Math.min(1, (1 - f) * 2.6)
      if (obj.kind === 'piece') {
        const x = obj.x + obj.vx * t,
          y = obj.y + obj.vy * t + obj.gravity * t * t * 0.5
        if (obj.spark) b.spark(x, y, obj.r * 2.25 * (1 - f), obj.color, t * 5)
        else b.oval(x, y, obj.r * (1 - f), obj.r * 1.36 * (1 - f), obj.color)
      } else if (obj.kind === 'ring') {
        const radius = ease(f) * obj.r
        if (obj.hot) {
          b.circle(obj.x, obj.y, radius * 0.68, 'rgba(255,196,31,.48)', '#fff29f', 3 * (1 - f))
          b.burst(obj.x, obj.y, radius, 0.5, 'rgba(255,250,150,.78)', 9)
        } else b.oval(obj.x, obj.y, radius, radius * 0.38, null, '#d6ffff', 2.4 * (1 - f))
      } else if (obj.kind === 'sink') {
        c.globalAlpha *= 1 - f
        const w = (obj.ship === 5 ? 92 : 43) * (1 - 0.75 * f)
        b.sprite('ship' + obj.ship, obj.x, obj.y + 18 * f, w, w, obj.sign * 1.44 * f)
      } else if (obj.kind === 'text') {
        const inset = Math.max(32, String(obj.msg).length * obj.size * 0.48)
        const x = clamp(obj.x, inset, 390 - inset),
          y = obj.y - obj.vy * ease(f)
        b.text(obj.msg, x, y, obj.size * (1 + 0.17 * Math.sin(Math.min(1, f * 3) * Math.PI)), obj.color, {
          stroke: obj.edge,
          sw: 3.6
        })
      }
      c.restore()
    }
    if (front)
      for (const v of this.icons) {
        const f = v.t / v.duration,
          x = mix(v.x, v.tx, f),
          y = mix(v.y, v.ty, f) - 32 * Math.sin(f * Math.PI),
          w = v.size * (1 + 0.27 * Math.sin(f * Math.PI))
        b.sprite(v.icon, x, y, w, w, Math.sin(f * TAU) * 0.34)
        b.spark(x - w * 0.42, y + w * 0.37, 5, '#fff684')
      }
  }
}
module.exports = Effects
