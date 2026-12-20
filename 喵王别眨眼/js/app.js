'use strict'

const { Run, TICK, clamp } = require('./sim')
const { VERSION, PORTS, OUTFITS } = require('./content')
const { Brush, layout } = require('./draw')
const Effects = require('./effects')
const battle = require('./battle')
const screens = require('./screens')
const { files } = require('./assets')

function defaults() {
  return {
    music: true,
    fx: true,
    vibrate: true,
    selected: 0,
    best: [0, 0, 0, 0],
    stars: [0, 0, 0],
    bestWave: 0,
    wins: 0,
    sinks: 0,
    combo: 0,
    koi: 0,
    seenBadges: 0,
    perfect: false,
    outfit: 0,
    seenOutfits: 1
  }
}
function readSave(host) {
  try {
    const raw = host.read()
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!data || data.ver !== VERSION) return null
    const p = defaults()
    for (const k of Object.keys(p)) {
      const val = data.profile[k]
      if (Array.isArray(p[k])) {
        p[k] = p[k].map((v, i) =>
          Array.isArray(val) && Number.isFinite(val[i]) ? Math.max(0, Math.floor(val[i])) : 0
        )
      } else if (typeof p[k] === typeof val) p[k] = val
    }
    p.stars = p.stars.map((n) => Math.min(3, n))
    if (!PORTS[p.selected]) p.selected = 0
    if (!OUTFITS[p.outfit] || OUTFITS[p.outfit].stars > p.stars.reduce((a, b) => a + b, 0)) p.outfit = 0
    const saved = Run.restore(data.saved)
    return { profile: p, saved: saved ? saved.snapshot() : null }
  } catch (err) {
    return null
  }
}

class Game {
  constructor(host) {
    this.host = host
    this.canvas = host.canvas
    this.ctx = this.canvas.getContext('2d')
    this.images = {}
    this.b = new Brush(this.ctx, this.images)
    const data = readSave(host)
    this.profile = data ? data.profile : defaults()
    this.saved = data ? data.saved : null
    this.run = null
    this.time = this.sceneTime = this.phaseAge = this.accumulator = this.saveAge = 0
    this.speed = 1
    this.controls = []
    this.modal = ''
    this.tab = 0
    this.perkPage = 0
    this.anim = new Effects()
    this.last = null
    this.hidden = false
    this.unlockedAudio = false
    this.ready = false
    this.loaded = 0
    this.error = ''
    this.loadCount = Object.keys(files).length
    this.pointer = null
    this.pressed = ''
    this.toast = null
    this.saving = true
  }
  load() {
    if (this.loading) return this.loading
    this.error = ''
    this.loaded = Object.keys(this.images).length
    this.loading = Promise.all(
      Object.keys(files).map((key) => {
        if (this.images[key]) return Promise.resolve()
        const file = 'art/' + files[key]
        return new Promise((resolve) => {
          let pic
          let done = false
          const complete = (ok) => {
            if (done) return
            done = true
            if (ok) {
              this.images[key] = pic
              this.loaded++
            } else this.error = file
            resolve()
          }
          try {
            pic = this.host.image()
            pic.onload = () => complete(true)
            pic.onerror = () => complete(false)
            pic.src = this.host.source(file)
          } catch (err) {
            complete(false)
          }
        })
      })
    ).then(() => {
      this.loading = null
      this.ready = this.loaded === this.loadCount
      this.render()
      return this.ready
    })
    return this.loading
  }
  resize(w, h, dpr = 1, top = 0, bottom = 0) {
    if (!(w > 0 && h > 0)) return
    this.cancel()
    if (!Number.isFinite(top)) top = 0
    if (!Number.isFinite(bottom)) bottom = 0
    if (top + bottom > h * 0.44) {
      top = 0
      bottom = 0
    }
    this.L = layout(w, h, Math.max(0, top), Math.max(0, bottom))
    this.w = w
    this.h = h
    this.dpr = clamp(dpr, 1, 2.5)
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
    this.render()
  }
  store() {
    const r = this.run
    let saved = this.saved
    if (r) saved = r.phase === 'won' || r.phase === 'lost' ? null : r.snapshot()
    try {
      const ok = this.host.write(JSON.stringify({ ver: VERSION, profile: this.profile, saved }))
      if (ok === false) throw Error('Storage unavailable')
      this.saving = true
    } catch (err) {
      if (this.saving) this.message('本机存储不可用，请保持游戏打开')
      this.saving = false
    }
    this.saveAge = 0
  }
  sound(id) {
    if (this.profile.fx && !this.hidden && this.unlockedAudio) this.host.sfx(id)
  }
  music() {
    if (!this.unlockedAudio) return
    const on = this.profile.music && !this.hidden
    const soft =
      this.modal === 'pause' ||
      this.modal === 'restart' ||
      (this.run && ['draft', 'won', 'lost'].indexOf(this.run.phase) >= 0)
    this.host.music(on ? (this.run ? 'battle' : 'home') : '', soft ? 0.31 : 0.65)
  }
  unlock() {
    this.host.unlock()
    if (this.unlockedAudio) return
    this.unlockedAudio = true
    this.music()
  }
  vibrate(strong = false) {
    if (this.profile.vibrate && !this.hidden) this.host.vibrate(strong)
  }
  toggle(id) {
    this.profile[id] = !this.profile[id]
    if (id === 'vibrate') this.vibrate()
    if (id === 'fx' && this.profile.fx) this.sound('tap')
    this.music()
    this.store()
  }
  message(text, life = 1.75) {
    this.toast = { text, left: life }
  }
  unlocked(i) {
    const stars = this.profile.stars
    return i === 0 || (i === 3 ? stars[0] > 0 : stars[i - 1] > 0)
  }
  badges() {
    const p = this.profile
    return [
      ['koi', '锦鲤初见', '首次召唤锦鲤', p.koi > 0],
      [4, '百发百中', '达成 3 连沉', p.combo >= 3],
      ['ship5', '船长克星', '首次守岛成功', p.wins > 0],
      [1, '毫发无伤', '全程无伤通关', p.perfect],
      [3, '航海大师', '收集全部 9 颗星', p.stars.reduce((a, b) => a + b, 0) >= 9],
      [14, '乘风破浪', '无尽抵达第 10 波', p.bestWave >= 10]
    ]
  }
  get stars() {
    return this.profile.stars.reduce((s, n) => s + n, 0)
  }
  get outfitCount() {
    return OUTFITS.filter((o) => o.stars <= this.stars).length
  }
  cat(pose) {
    return (OUTFITS[this.profile.outfit] || OUTFITS[0]).prefix + pose
  }
  wear(i) {
    const o = OUTFITS[i]
    if (!o || o.stars > this.stars) {
      if (o) this.message('再收集 ' + (o.stars - this.stars) + ' 颗星解锁')
      return
    }
    this.profile.outfit = i
    this.sound('loot')
    this.message('已换上' + o.name)
    this.store()
  }
  hasNewBadges() {
    return (
      this.badges().filter((x) => x[3]).length > this.profile.seenBadges ||
      this.outfitCount > this.profile.seenOutfits
    )
  }
  begin(port, save = null) {
    this.profile.selected = port
    this.run = (save && Run.restore(save)) || new Run(port, Math.floor(Math.random() * 4294967295))
    this.saved = null
    this.modal = ''
    this.speed = 1
    this.phaseAge = this.accumulator = this.sceneTime = 0
    this.anim = new Effects()
    this.newRecord = false
    this.unlockText = ''
    this.newOutfit = ''
    this.toast = null
    this.sound('start')
    this.handleEvents()
    this.store()
    this.music()
  }
  start() {
    if (this.saved) this.begin(this.saved.port, this.saved)
    else this.begin(this.profile.selected)
  }
  finish() {
    const p = this.profile,
      r = this.run,
      i = r.port
    this.saved = null
    this.newRecord = r.score > p.best[i]
    p.best[i] = Math.max(p.best[i], r.score)
    p.sinks += r.stats.sinks
    p.koi += r.stats.koi
    p.combo = Math.max(p.combo, r.stats.combo)
    if (i === 3) p.bestWave = Math.max(p.bestWave, r.wave)
    if (r.phase === 'won') {
      p.wins++
      if (p.stars[i] === 0)
        this.unlockText = ['解锁落霞湾和无尽远航！', '新航线解锁！前往星灯岛', '三座海港全部守住啦！'][i]
      const count = this.outfitCount
      p.stars[i] = Math.max(r.starCount, p.stars[i])
      if (this.outfitCount > count) this.newOutfit = OUTFITS[this.outfitCount - 1].name
      if (r.stats.damage === 0) p.perfect = true
      if (i < 2 && p.stars[i + 1] === 0) p.selected = i + 1
    }
    this.store()
    this.music()
  }
  home(save) {
    this.saved = save && this.run ? this.run.snapshot() : null
    this.run = null
    this.modal = ''
    this.accumulator = this.phaseAge = 0
    this.speed = 1
    this.anim = new Effects()
    this.toast = null
    this.music()
    this.store()
    if (save && this.saving) this.message('本局进度已保存')
  }
  selectPort(i) {
    if (!this.unlocked(i)) {
      this.message(i === 3 ? '通过晴风港解锁' : '通过' + PORTS[i - 1].name + '解锁')
      return
    }
    if (this.saved && this.saved.port !== i) {
      this.pendingPort = i
      this.open('change')
      return
    }
    this.profile.selected = i
    this.modal = ''
    this.store()
    this.message('已选择' + PORTS[i].name, 1.3)
  }
  confirm() {
    if (this.modal === 'restart') this.begin(this.run.port)
    else {
      this.saved = null
      this.selectPort(this.pendingPort)
    }
  }
  open(name) {
    this.modal = name
    this.tab = 0
    this.toast = null
    if (name === 'pause') this.perkPage = 0
    if (name === 'badges') {
      if (this.outfitCount > this.profile.seenOutfits) this.tab = 1
      this.profile.seenOutfits = this.outfitCount
      this.profile.seenBadges = this.badges().filter((v) => v[3]).length
      this.store()
    }
    this.music()
  }
  close() {
    this.modal = this.modal === 'restart' ? 'pause' : this.modal === 'change' ? 'map' : ''
    this.toast = null
    this.music()
    this.last = null
  }
  pause() {
    if (!this.run || !this.run.active || this.modal) return
    this.cancel()
    this.open('pause')
    this.store()
  }
  changeSpeed() {
    this.speed = this.speed === 1 ? 2 : 1
  }
  watch(i) {
    if (this.modal || !this.run) return
    const prev = this.run.phase
    this.run.watch(i)
    if (prev !== this.run.phase) this.phaseAge = 0
    this.handleEvents()
  }
  aim(id) {
    if (this.modal || !this.run) return
    this.run.aim(id)
    this.handleEvents()
  }
  choose(id) {
    if (!this.run || !this.run.choose(id)) return
    this.sound('loot')
    this.phaseAge = this.accumulator = 0
    this.handleEvents()
    this.music()
    this.store()
  }
  reroll() {
    if (this.run && this.run.redraw()) {
      this.sound('deal')
      this.phaseAge = 0
      this.store()
    }
  }
  handleEvents() {
    if (!this.run) return
    const events = this.run.flush()
    for (const e of events) {
      this.anim.receive(this, e)
      if (e.type === 'lost' || e.type === 'won') this.finish()
      if (e.type === 'draft') {
        this.store()
        this.music()
      }
    }
  }
  hide() {
    if (this.hidden) return
    this.hidden = true
    this.cancel()
    if (this.run && this.run.phase === 'play' && !this.modal) this.pause()
    if (this.ready) this.store()
    this.last = null
    this.music()
    if (this.host.suspend) this.host.suspend()
  }
  show() {
    this.hidden = false
    this.last = null
    this.music()
  }
  update(dt) {
    if (this.hidden || !this.ready) return
    this.time += dt
    if (this.toast) this.toast.left -= dt
    if (!this.run || this.modal) return
    const r = this.run
    this.phaseAge += dt
    const rate = r.phase === 'play' ? this.speed : 1
    this.sceneTime += dt * rate
    this.anim.step(dt * rate)
    if (r.phase === 'play' || r.phase === 'clear') {
      this.accumulator += dt * rate
      while (this.accumulator + 1e-9 >= TICK) {
        const phase = r.phase
        r.step(TICK)
        this.accumulator -= TICK
        if (r.events.length) this.handleEvents()
        if (r.phase !== phase) {
          this.phaseAge = 0
          this.accumulator = 0
          break
        }
      }
      this.saveAge += dt
      if (this.saveAge >= 3.5) this.store()
    }
  }
  frame(ms) {
    if (this.hidden) return
    if (!Number.isFinite(ms)) ms = Date.now()
    const dt = this.last === null ? 0 : clamp((ms - this.last) / 1000, 0, 0.12)
    this.last = ms
    this.update(dt)
    // Idle screens still animate, but need fewer repaints. Input paints immediately.
    const fighting = this.run && this.run.phase === 'play' && !this.modal
    if (!fighting && ms >= this.lastPaint && ms - this.lastPaint < 30) return
    this.lastPaint = ms
    this.render()
  }
  render() {
    if (!this.L || this.hidden) return
    const L = this.L,
      c = this.ctx,
      b = this.b
    const s = this.dpr * L.scale
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalAlpha = 1
    c.lineJoin = 'round'
    c.lineCap = 'round'
    b.rect(0, 0, this.canvas.width, this.canvas.height, '#0b2e47')
    c.setTransform(s, 0, 0, s, L.xOffset * this.dpr, 0)
    c.save()
    c.beginPath()
    c.rect(0, 0, 390, L.H)
    c.clip()
    this.controls = []
    if (!this.ready) {
      b.rect(0, 0, 390, L.H, b.gradient(0, L.H, ['#258ad2', '#27c6c6']))
      if (this.images.logo) b.sprite('logo', 195, L.center - 66, 290, 113)
      else b.text('喵王别眨眼', 195, L.center - 68, 34, '#ffe97a', { stroke: '#71341d', sw: 5 })
      b.meter(75, L.center + 17, 240, 15, this.loaded / this.loadCount, ['#fff0a2', '#f89b1f'])
      b.text(this.error ? '装船失败，点一下重试' : '小猫们正在上船…', 195, L.center + 62, 16)
      if (this.error) this.hit('reload', 195, L.center, 390, L.H, () => this.load())
    } else {
      if (!this.run) screens.home(this)
      else {
        battle.draw(this)
        if (this.run.phase === 'draft') {
          this.controls = []
          screens.draft(this)
        }
        if (this.run.phase === 'won' || this.run.phase === 'lost') {
          this.controls = []
          screens.result(this)
        }
        if (this.run.phase === 'clear') this.controls = []
      }
      if (this.modal) screens.modal(this)
      screens.toast(this)
    }
    c.restore()
  }
  hit(id, x, y, w, h, fn, instant = false) {
    this.controls.push({ id, x, y, w, h, fn, instant })
  }
  control(x, y) {
    const L = this.L
    x = (x - L.xOffset) / L.scale
    y /= L.scale
    for (let i = this.controls.length - 1; i >= 0; i--) {
      const q = this.controls[i]
      if (Math.abs(x - q.x) <= q.w * 0.5 && Math.abs(y - q.y) <= q.h * 0.5) return q
    }
    return null
  }
  down(x, y) {
    if (this.hidden || this.pointer || !this.L) return
    this.unlock()
    const q = this.control(x, y)
    if (!q) return
    this.pointer = { id: q.id, slide: q.instant }
    this.pressed = q.id
    if (q.instant) q.fn()
    this.render()
  }
  move(x, y) {
    if (!this.pointer) return
    const q = this.control(x, y)
    if (this.pointer.slide) {
      if (this.pointer.slide === true && q && q.instant === true && q.id !== this.pointer.id) {
        this.pointer.id = this.pressed = q.id
        q.fn()
      }
    } else this.pressed = q && q.id === this.pointer.id ? q.id : ''
  }
  up(x, y) {
    if (!this.pointer) return
    const p = this.pointer,
      q = this.control(x, y)
    this.cancel()
    if (!p.slide && q && p.id === q.id) {
      if (q.id !== 'start' && q.id !== 'toggle1') this.sound('tap')
      q.fn()
    }
    this.render()
  }
  cancel() {
    this.pressed = ''
    this.pointer = null
  }
  key(key) {
    if (this.hidden || !this.ready) return
    this.unlock()
    const k = key.toLowerCase()
    if (k === 'escape' || k === 'p' || k === ' ') {
      if (this.modal) this.close()
      else if (this.run) this.pause()
    } else if (k === 'm') {
      this.toggle('music')
    } else {
      let id = ''
      const i = ['1', '2', '3'].indexOf(k)
      if (i >= 0) id = this.run && this.run.phase === 'draft' ? 'pick' + i : 'job' + i
      else if (k === 'enter') id = this.modal === 'pause' ? 'resume' : this.run ? 'next' : 'start'
      else if (k === 's') id = 'speed'
      const q = this.controls.find((x) => x.id === id)
      if (q) q.fn()
    }
    this.render()
  }
}
module.exports = { Game, defaults }
