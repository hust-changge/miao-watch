'use strict'

const { PORTS, FOES, PERKS, PERK, MAX_ARCHERS, ARCHER_SPOTS, WAVES, VERSION } = require('./content')
const LANES = [0.125, 0.314, 0.5, 0.686, 0.875]
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
const sq = (n) => n * n
const TICK = 1 / 60
const BASE_TIME = [1, 1.23, 1.09]
const EXTRA = [
  { id: 'repair', name: '紧急抢修', detail: '立即恢复 35 点城防', icon: 9, group: 3 },
  { id: 'supply', name: '满舱鲜鱼', detail: '立即补给 24 条鱼', icon: 8, group: 0 },
  { id: 'valor', name: '百战之勇', detail: '本局所有伤害再提高 10%', icon: 6, group: 1 }
]
EXTRA.forEach((p) => {
  PERK[p.id] = p
})

// A formation is a compact timetable of [time, kind, lane]. Negative times give the
// first boats a head start in the ready scene. Later pairs create splash opportunities.
const PLANS = [
  [
    [-2, 0, 1],
    [-0.55, 0, 3],
    [2.9, 0, 2],
    [5.4, 0, 0],
    [7.7, 4, 4],
    [9.7, 0, 2],
    [10.4, 0, 3],
    [12.9, 0, 1]
  ],
  [
    [0, 0, 1],
    [0.3, 0, 2],
    [2.6, 1, 4],
    [4.4, 0, 3],
    [5, 1, 0],
    [7.3, 0, 2],
    [7.55, 0, 3],
    [9.1, 4, 0],
    [10.7, 1, 4],
    [12.2, 1, 1],
    [13.6, 0, 2],
    [14.4, 1, 3]
  ],
  [
    [0, 2, 2],
    [0.6, 0, 1],
    [1.7, 1, 4],
    [3.1, 0, 0],
    [3.6, 0, 3],
    [5.2, 2, 1],
    [5.5, 0, 2],
    [6.6, 1, 3],
    [8.2, 4, 4],
    [9.6, 2, 3],
    [10, 0, 2],
    [11.6, 1, 0],
    [13.8, 2, 1],
    [14.2, 1, 4],
    [15.4, 0, 2]
  ],
  [
    [0, 3, 3],
    [0.4, 0, 1],
    [1.1, 2, 2],
    [2.8, 1, 0],
    [3.5, 1, 4],
    [4.2, 0, 1],
    [5.5, 3, 0],
    [6, 2, 3],
    [7.6, 0, 2],
    [7.8, 1, 1],
    [8.4, 4, 4],
    [9.4, 0, 3],
    [10, 2, 2],
    [10.8, 1, 0],
    [12.4, 3, 4],
    [13.1, 1, 1],
    [14, 2, 3],
    [15.5, 0, 2],
    [16, 0, 1]
  ],
  [
    [0, 5, 2],
    [0.3, 0, 0],
    [0.65, 0, 4],
    [2.6, 1, 1],
    [3.3, 1, 3],
    [5.1, 2, 4],
    [6.6, 4, 0],
    [8, 0, 3],
    [9.1, 1, 0],
    [10.7, 2, 1],
    [12.9, 1, 4],
    [15.3, 3, 0],
    [16.8, 0, 3]
  ]
]

function validSnapshot(raw) {
  const num = Number.isFinite
  const count = (n) => Number.isInteger(n) && n >= 0
  const hasPerk = (id) => Object.prototype.hasOwnProperty.call(PERK, id)
  return (
    raw &&
    raw.ver === VERSION &&
    Number.isInteger(raw.port) &&
    PORTS[raw.port] &&
    ['ready', 'play', 'draft', 'clear'].indexOf(raw.phase) >= 0 &&
    Number.isInteger(raw.wave) &&
    raw.wave > 0 &&
    (raw.wave <= WAVES || raw.port === 3) &&
    num(raw.hp) &&
    raw.hp > 0 &&
    num(raw.maxHp) &&
    raw.hp <= raw.maxHp &&
    raw.stats &&
    ['fish', 'sinks', 'volleys', 'guns', 'koi', 'combo', 'escaped', 'damage', 'seen', 'bosses'].every((k) =>
      count(raw.stats[k])
    ) &&
    raw.mods &&
    Object.keys(raw.mods).every((k) => hasPerk(k) && count(raw.mods[k])) &&
    count(raw.rng) &&
    count(raw.fish) &&
    raw.fish <= 99 &&
    num(raw.clock) &&
    num(raw.elapsed) &&
    count(raw.score) &&
    count(raw.seq) &&
    count(raw.total) &&
    count(raw.marks) &&
    raw.marks < 8 &&
    [-1, 0, 1, 2].indexOf(raw.focus) !== -1 &&
    count(raw.archers) &&
    raw.archers <= MAX_ARCHERS &&
    Array.isArray(raw.work) &&
    raw.work.length === 3 &&
    raw.work.every((x) => num(x) && x >= 0 && x <= 1) &&
    Array.isArray(raw.timers) &&
    raw.timers.length === raw.archers &&
    raw.timers.every(num) &&
    (!raw.surge || (num(raw.surge.t) && Array.isArray(raw.surge.hit))) &&
    (raw.phase !== 'clear' || num(raw.clearTime)) &&
    Array.isArray(raw.shots) &&
    Array.isArray(raw.queue) &&
    Array.isArray(raw.foes) &&
    raw.shots.every(
      (s) =>
        s &&
        ['hostile', 'arrow', 'ball'].indexOf(s.kind) >= 0 &&
        [s.x, s.p, s.tx, s.tp, s.t, s.duration, s.power].every(num) &&
        s.duration > 0
    ) &&
    raw.foes.every(
      (e) =>
        e &&
        count(e.type) &&
        FOES[e.type] &&
        e.hp > 0 &&
        [e.id, e.x, e.p, e.hp, e.max, e.speed, e.stop, e.reload, e.ice, e.hit, e.recoil].every(num)
    ) &&
    raw.queue.every(
      (a) => Array.isArray(a) && num(a[0]) && count(a[1]) && FOES[a[1]] && count(a[2]) && a[2] < LANES.length
    ) &&
    Array.isArray(raw.options) &&
    raw.options.every(hasPerk) &&
    Object.keys(raw).every((k) => !(k in Run.prototype)) &&
    (raw.phase !== 'draft' || raw.options.length === 3)
  )
}

class Run {
  constructor(port, seed) {
    this.ver = VERSION
    this.port = PORTS[port] ? port : 0
    this.rng = seed >>> 0 || 51921
    this.wave = 1
    this.hp = this.maxHp = 100
    this.fish = 3
    this.archers = 0
    this.focus = -1
    this.work = [0, 0, 0]
    this.timers = []
    this.marks = 0
    this.score = this.streak = this.clock = this.seq = 0
    this.lastSink = -10
    this.options = []
    this.mods = {}
    this.stats = {
      fish: 0,
      sinks: 0,
      volleys: 0,
      guns: 0,
      koi: 0,
      combo: 0,
      escaped: 0,
      damage: 0,
      seen: 0,
      bosses: 0
    }
    this.events = []
    this.prepare()
  }

  // Only plain data is stored. Visual effects and audio triggers are deliberately transient.
  snapshot() {
    const state = Object.assign({}, this)
    delete state.events
    return JSON.parse(JSON.stringify(state))
  }
  static restore(data) {
    if (!validSnapshot(data)) return null
    const r = Object.create(Run.prototype)
    Object.assign(r, JSON.parse(JSON.stringify(data)))
    r.events = []
    return r
  }
  emit(type, detail) {
    this.events.push(Object.assign({ type }, detail))
  }
  flush() {
    const out = this.events
    this.events = []
    return out
  }
  random() {
    let x = this.rng
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    this.rng = x >>> 0
    return this.rng / 4294967296
  }
  mod(id) {
    return this.mods[id] || 0
  }
  get round() {
    return ((this.wave - 1) % WAVES) + 1
  }
  get loop() {
    return Math.floor((this.wave - 1) / WAVES)
  }
  get zone() {
    return this.port === 3 ? this.loop % 3 : this.port
  }
  get yieldFish() {
    return 3 + 2 * this.mod('net')
  }
  get hireCost() {
    return 4 - this.mod('bait')
  }
  get full() {
    return this.archers >= MAX_ARCHERS
  }
  get active() {
    return this.phase === 'play' || this.phase === 'ready'
  }
  get starCount() {
    if (this.phase !== 'won') return 0
    return 1 + (this.hp >= this.maxHp * 0.5 ? 1 : 0) + (this.stats.koi >= 5 ? 1 : 0)
  }
  cost(i) {
    return i === 0 ? 0 : i === 1 ? this.hireCost : 2
  }
  duration(i) {
    return BASE_TIME[i] / (1 + 0.22 * this.mod('fleet'))
  }
  hasTarget() {
    return this.foes.some((e) => e.hp > 0)
  }
  isAttack(i) {
    return i === 2 || (i === 1 && this.full)
  }

  prepare() {
    this.elapsed = 0
    this.aimed = 0
    this.queue = []
    this.foes = []
    this.shots = []
    this.surge = null
    this.tide = 0
    this.rerolled = false
    this.options = []
    this.phase = this.wave === 1 ? 'ready' : 'play'
    const m = this.random() > 0.5
    // Keep the first lesson stable. Later waves vary their approach without
    // changing the number or strength of adversaries.
    const push = (t, type, lane) => {
      if (this.wave > 1 && type !== 5 && this.random() < 0.32) {
        lane = clamp(lane + (this.random() < 0.5 ? -1 : 1), 0, 4)
      }
      this.queue.push([t, type, m ? 4 - lane : lane])
    }
    PLANS[this.round - 1].forEach((a) => push(a[0], a[1], a[2]))
    if (this.zone === 1 && this.round >= 2) {
      push(6.7, 1, 4)
      push(12.8, 0, 0)
    }
    if (this.zone === 2) {
      push(2.3, 0, 3)
      push(7, 1, 1)
      if (this.round >= 2) {
        push(9, 2, 4)
        push(13.2, 1, 2)
      }
      if (this.round === 5) {
        push(4, 3, 0)
        push(13.7, 3, 4)
      }
    }
    // Endless mode keeps the small introductory waves dense after the first voyage.
    if (this.loop > 0) {
      for (let k = 0; k < Math.min(9, this.loop + 3); k++) {
        push(1.25 + k * 1.79, [2, 1, 3, 2, 0][k % 5], (k * 3 + 1) % 5)
      }
    }
    this.queue.sort((a, b) => a[0] - b[0])
    this.total = this.queue.length
    this.processSpawns()
    if (this.focus < 0 && this.wave > 1) this.focus = 0
    this.emit('wave', { wave: this.wave })
  }

  spawn(kind, lane, ahead) {
    const spec = FOES[kind],
      port = PORTS[this.port]
    // Keep simultaneous arrivals visually distinct, including when a speedboat
    // would otherwise overtake a slower hull immediately in front of it.
    if (kind !== 5 && this.foes.length) {
      const costs = LANES.map((x, i) => {
        let risk = Math.abs(lane - i) * 0.12
        for (const e of this.foes) {
          if (e.lane !== i || e.hp <= 0) continue
          if (e.type === 5) risk += 4
          else if (e.p < 0.25) risk += 2
          else if (kind === 3 && e.type === 3) risk += 3
          else if (spec.speed > e.speed) risk += 0.6
          else risk += 0.15
        }
        return risk
      })
      lane = costs.indexOf(Math.min.apply(null, costs))
    }
    const hpFactor =
      [1, 1.18, 1.42, 1.64, 1.76][this.round - 1] *
      (1 + 0.62 * this.loop + 0.4 * this.loop * this.loop + 0.13 * this.loop ** 3)
    const base = kind === 5 ? spec.hp / 1.3 : spec.hp
    const max = Math.ceil(base * port.hp * hpFactor)
    const speed = spec.speed * port.speed * (1 + Math.min(0.55, this.loop * 0.055))
    const stop = kind === 3 ? 0.57 : kind === 5 ? 0.44 : 1
    const e = {
      id: ++this.seq,
      type: kind,
      x: LANES[lane],
      lane,
      p: Math.min(stop, speed * ahead),
      hp: max,
      max,
      speed,
      stop,
      reload: 0,
      ice: 0,
      hit: Math.ceil(spec.hit * port.damage * (1 + 0.12 * this.loop)),
      recoil: 0,
      angry: false,
      nextCall: 7.4
    }
    this.foes.push(e)
    this.stats.seen |= 1 << kind
    this.emit('spawn', { id: e.id, kind, x: e.x, p: e.p })
  }
  processSpawns() {
    while (this.queue.length && this.queue[0][0] <= this.elapsed) {
      const a = this.queue.shift()
      this.spawn(a[1], a[2], Math.max(0, -a[0]))
    }
  }

  // Assigning attention is free. Work is retained between switches, so rapid taps
  // neither erase progress nor create free resources.
  watch(i) {
    if (!this.active || !Number.isInteger(i) || i < 0 || i > 2) return false
    if (this.fish < this.cost(i)) {
      this.emit('need', { i, missing: this.cost(i) - this.fish })
      return false
    }
    if (i === this.focus) return true
    this.focus = i
    if (this.phase === 'ready') this.phase = 'play'
    this.emit('focus', { i })
    return true
  }
  // Optional target priority leaves the production order and all progress intact.
  aim(id) {
    if (this.phase !== 'play' || !this.foes.some((e) => e.hp > 0 && e.id === id)) return false
    this.aimed = this.aimed === id ? 0 : id
    this.emit('aim', { id: this.aimed })
    return true
  }

  giveFish(n) {
    const before = this.fish
    this.fish = Math.min(99, this.fish + n)
    this.stats.fish += this.fish - before
  }
  heal(n) {
    const before = this.hp
    this.hp = Math.min(this.hp + n, this.maxHp)
    if (this.hp > before) this.emit('heal', { n: this.hp - before })
  }
  hurt(n) {
    if (n <= 0 || this.phase !== 'play') return
    this.stats.damage += Math.min(this.hp, n)
    this.hp = Math.max(0, this.hp - n)
    this.emit('hurt', { n })
    if (this.hp <= 0) {
      this.phase = 'lost'
      this.emit('lost')
    }
  }

  // The three paw seals only count completed orders. The koi sweeps across the
  // water over time and can also catch a boat that spawns in the middle of its run.
  mark(i) {
    const flag = 1 << i
    if ((this.marks & flag) !== 0) return
    this.marks |= flag
    this.emit('mark', { i })
    if (this.marks === 7) this.pendingMark = flag
  }
  startSurge() {
    this.marks = this.mod('echo') ? this.pendingMark : 0
    this.stats.koi++
    this.surge = { t: 0, hit: [] }
    if (this.mod('heal')) this.heal(6)
    this.emit('surge')
  }
  tickSurge(dt) {
    if (this.marks === 7 && !this.surge && this.hasTarget()) this.startSurge()
    const s = this.surge
    if (!s) return
    s.t += dt
    const front = 1.13 - 1.57 * s.t
    for (const e of this.foes) {
      if (e.hp <= 0 || s.hit.indexOf(e.id) >= 0 || e.p < front) continue
      s.hit.push(e.id)
      const bonus = this.mod('koi')
      const amount = (13 + this.round + 2 * this.loop) * (1 + bonus)
      this.hit(e, amount, 'wave')
      this.knock(e, 0.16 + 0.12 * bonus)
    }
    if (s.t >= 0.94) this.surge = null
  }
  knock(e, amount) {
    // Once the flagship has dropped anchor it can no longer be stun-locked.
    if (e.type === 5 && e.p >= e.stop - 1e-6) return
    const strength = (e.type === 5 ? 0.1 : e.type === 2 ? 0.65 : 1) / (1 + this.loop * 0.17)
    e.p = Math.max(0.005, e.p - strength * amount)
    e.recoil = 0.16
  }

  workTick(dt) {
    const i = this.focus
    if (i < 0) return
    if (this.fish < this.cost(i)) {
      this.focus = 0
      this.emit('auto', { i })
      return
    }
    this.work[i] = Math.min(1, this.work[i] + dt / this.duration(i))
    if (this.work[i] < 1 - 1e-8) return
    if (this.isAttack(i) && !this.hasTarget()) return
    this.work[i] = 0
    const volley = i === 1 && this.full
    const bill = this.cost(i)
    this.fish -= bill
    const amount = i === 0 ? Math.min(this.yieldFish, 99 - this.fish) : -bill
    if (i === 0) {
      this.giveFish(amount)
    } else if (i === 1) {
      if (volley) {
        this.stats.volleys++
        for (let j = 0; j < this.archers; j++) this.arrow(j, true)
      } else {
        this.timers.push(0.07)
        this.archers++
      }
    } else {
      this.stats.guns++
      this.fire()
    }
    this.emit('work', { i, volley, n: amount })
    this.mark(i)
  }

  // Reserve in-flight arrows on each target. A full line of archers will spread
  // fire instead of wasting six arrows on the same almost-sunk skiff.
  target(gun) {
    let best = null,
      rank = -Infinity
    for (const e of this.foes) {
      if (e.hp <= 0) continue
      let score =
        e.p +
        (e.type === 3 ? 0.25 + e.reload * 0.31 : e.type === 5 ? 0.1 : 0) +
        (this.aimed === e.id ? 2.65 : 0)
      if (e.type === 1) score += 0.11
      if (gun) {
        const radius = this.radius()
        if (e.type === 2) score += 0.22
        for (const other of this.foes) {
          if (other === e || other.hp <= 0) continue
          if (this.distance2(e, other) < radius * radius) score += 0.36
        }
      } else {
        let reserved = 0
        for (const shot of this.shots) {
          if (shot.kind === 'arrow' && shot.id === e.id) reserved += this.arrowValue(e, shot.power)
        }
        if (reserved >= e.hp) score -= 5
      }
      if (score > rank) {
        rank = score
        best = e
      }
    }
    return best
  }
  arrowValue(e, power) {
    const pierce = this.mod('pierce')
    if (e.type === 2 && !pierce) return Math.max(1, Math.floor(power * 0.5))
    if (e.type === 5 && pierce) return power * 2
    return power
  }
  arrow(j, volley) {
    const e = this.target(false)
    if (!e) return
    const x = ARCHER_SPOTS[j]
    const power = 3 * (1 + 0.4 * this.mod('bow')) * (volley ? 2 : 1)
    const duration = 0.115 + Math.hypot(x - e.x, 1 - e.p) * 0.205 + (volley ? j * 0.022 : 0)
    this.shots.push({ kind: 'arrow', t: 0, duration, x, p: 1.03, tx: e.x, tp: e.p, id: e.id, power, volley })
    this.emit('arrow', { j, volley })
  }
  radius() {
    return 0.245 * (1 + 0.5 * this.mod('blast'))
  }
  distance2(a, b) {
    return sq(a.x - b.x) + sq((a.p - b.p) * 0.82)
  }
  fire() {
    const e = this.target(true)
    if (!e) return
    const duration = 0.31 + 0.14 * (1 - e.p)
    this.shots.push({
      kind: 'ball',
      t: 0,
      duration,
      x: 0.5,
      p: 1.02,
      tx: e.x,
      tp: e.p,
      id: e.id,
      power: 20 * (1 + 0.6 * this.mod('fire'))
    })
    this.emit('fire', { x: e.x, p: e.p })
  }
  detonate(shot) {
    const radius = this.radius()
    this.emit('boom', { x: shot.tx, p: shot.tp, r: radius })
    for (const e of this.foes) {
      if (e.hp <= 0) continue
      const d = sq(e.x - shot.tx) + sq((e.p - shot.tp) * 0.82)
      if (d > sq(radius) && shot.id !== e.id) continue
      this.hit(e, shot.power * (d < 0.005 ? 1 : 0.76), 'ball')
      if (this.mod('ice')) e.ice = 3
      this.knock(e, 0.038 + 0.034 * this.mod('blast'))
    }
  }
  hit(e, power, kind) {
    if (e.hp <= 0) return
    const crit = this.mod('lucky') > 0 && this.random() < this.mod('lucky') * 0.25
    const n = Math.max(1, Math.round(power * (crit ? 2 : 1) * (1 + 0.1 * this.mod('valor'))))
    e.hp -= n
    this.emit('hit', { id: e.id, x: e.x, p: e.p, n, kind, crit })
    if (e.hp <= 0) {
      this.stats.sinks++
      this.streak = this.clock - this.lastSink <= 1.8 ? this.streak + 1 : 1
      this.lastSink = this.clock
      this.stats.combo = Math.max(this.stats.combo, this.streak)
      const points = Math.round(FOES[e.type].score * (1 + Math.min(9, this.streak - 1) * 0.15))
      this.score += points
      if (e.type === 4) {
        this.giveFish(6)
        this.heal(8)
      } else if (e.type === 5) this.stats.bosses++
      if (this.mod('gift') && this.stats.sinks % 3 === 0) {
        this.giveFish(3)
        this.emit('gift')
      }
      this.emit('sink', { id: e.id, x: e.x, p: e.p, enemy: e.type, points, streak: this.streak })
    }
  }
  attackTick(dt) {
    for (let j = 0; j < this.timers.length; j++) {
      this.timers[j] -= dt
      if (this.timers[j] <= 0 && this.hasTarget()) {
        this.arrow(j, false)
        this.timers[j] = (1.58 + j * 0.011) / (1 + 0.35 * this.mod('rain'))
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i]
      b.t += dt
      const e = b.kind === 'hostile' ? null : this.foes.find((a) => a.hp > 0 && a.id === b.id)
      if (e) {
        b.tx = e.x
        b.tp = e.p
      }
      if (b.t < b.duration) continue
      this.shots.splice(i, 1)
      if (b.kind === 'hostile') {
        this.hurt(b.power)
        if (this.phase === 'lost') return
      } else if (b.kind === 'ball') this.detonate(b)
      else if (e) this.hit(e, this.arrowValue(e, b.power), b.volley ? 'volley' : 'arrow')
    }
  }

  // Foes that fire from offshore need a real line of sight. A strong push delays
  // the next shell without deleting shells already in the air.
  sailTick(dt) {
    const phaseTime = this.elapsed % 10
    const highTide = this.zone === 1 && phaseTime >= 6 && phaseTime < 8.5
    if (highTide && !this.tide) this.emit('tide')
    this.tide = highTide ? 1 : 0
    const callers = []
    for (const e of this.foes) {
      if (e.hp <= 0) continue
      e.recoil = Math.max(0, e.recoil - dt)
      e.ice = Math.max(0, e.ice - dt)
      const speed = e.speed * (e.ice > 0 ? 0.45 : 1) * (highTide ? 1.6 : 1)
      if (e.recoil <= 0) e.p = Math.min(e.stop, e.p + dt * speed)
      if (e.type === 5) {
        if (e.hp <= e.max * 0.45 && !e.angry) {
          e.angry = true
          this.emit('rage')
        }
        if (this.zone === 2 && this.elapsed >= e.nextCall) {
          callers.push([1, this.random() < 0.5 ? 0 : 4, 0])
          e.nextCall += e.angry ? 4.8 : 7.4
          this.total++
        }
      }
      if (e.p + 1e-6 < e.stop) continue
      if (e.type === 3 || e.type === 5) {
        const interval = e.type === 5 ? (e.angry ? 2.18 : 3.2) : 2.95
        e.reload += (dt / interval) * (e.ice > 0 ? 0.65 : 1)
        if (e.reload >= 1) {
          e.reload = 0
          this.shots.push({
            kind: 'hostile',
            t: 0,
            duration: 0.56,
            x: e.x,
            p: e.p,
            tx: 0.34 + 0.32 * this.random(),
            tp: 1.07,
            power: e.hit
          })
          this.emit('hostile', { x: e.x, p: e.p })
        }
      } else {
        e.hp = 0
        this.stats.escaped++
        this.emit('ram', { x: e.x, p: e.p, enemy: e.type })
        this.hurt(e.hit)
        if (this.phase === 'lost') return
      }
    }
    callers.forEach((a) => this.spawn(a[0], a[1], 0))
  }
  draft(exclude) {
    const possible = PERKS.filter((p) => this.mod(p.id) < p.max)
    const fill = EXTRA.filter((p) => p.id !== 'repair' || this.hp < this.maxHp)
    while (possible.length < 6 && fill.length) possible.push(fill.shift())
    if (possible.length < 3) for (const p of EXTRA) if (possible.indexOf(p) < 0) possible.push(p)
    const choices = [],
      groups = []
    const add = (p) => {
      choices.push(p.id)
      groups.push(p.group)
    }
    if (this.hp < this.maxHp * 0.38) {
      const lifesaver = possible.find(
        (p) => (p.id === 'wall' || p.id === 'heal' || p.id === 'repair') && exclude.indexOf(p.id) < 0
      )
      if (lifesaver) add(lifesaver)
    }
    while (choices.length < 3) {
      const remaining = possible.filter((p) => choices.indexOf(p.id) < 0)
      let pool = remaining.filter((p) => exclude.indexOf(p.id) < 0)
      if (!pool.length) pool = remaining
      const fresh = pool.filter((p) => groups.indexOf(p.group) < 0)
      if (fresh.length) pool = fresh
      add(pool[Math.floor(this.random() * pool.length)])
    }
    this.options = choices
  }
  redraw() {
    if (this.phase !== 'draft' || this.rerolled) return false
    this.rerolled = true
    this.draft(this.options)
    return true
  }
  choose(id) {
    if (this.phase !== 'draft' || this.options.indexOf(id) < 0) return false
    if (id === 'supply') this.giveFish(24)
    else if (id === 'repair') this.heal(35)
    else {
      this.mods[id] = this.mod(id) + 1
      if (id === 'wall') {
        this.maxHp += 30
        this.heal(45)
      }
    }
    this.wave++
    this.prepare()
    return true
  }
  clear() {
    this.shots = []
    this.surge = null
    this.tide = 0
    this.phase = 'clear'
    this.clearTime = 0
    this.score += Math.round(200 * this.wave + this.hp * 3)
    this.emit('clear')
  }
  step(dt) {
    if (this.phase === 'clear') {
      this.clearTime += dt
      if (this.clearTime >= 1.05) {
        if (this.wave === WAVES && this.port !== 3) {
          this.phase = 'won'
          this.score += this.starCount * 500
          this.emit('won')
        } else {
          this.phase = 'draft'
          this.draft([])
          this.emit('draft')
        }
      }
      return
    }
    if (this.phase !== 'play') return
    this.clock += dt
    this.elapsed += dt
    this.processSpawns()
    this.workTick(dt)
    this.tickSurge(dt)
    this.attackTick(dt)
    if (this.phase === 'lost') return
    this.sailTick(dt)
    this.foes = this.foes.filter((e) => e.hp > 0)
    if (this.aimed && !this.foes.some((e) => e.id === this.aimed)) this.aimed = 0
    if (this.phase !== 'play') return
    if (!this.queue.length && !this.foes.length && !this.shots.some((b) => b.kind === 'hostile')) this.clear()
  }
}

module.exports = { Run, TICK, clamp, validSnapshot }
