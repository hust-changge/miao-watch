const { Game } = require('app')
const { delay, volume } = require('speaker')
const canvas = document.getElementById('screen')
const bg = document.getElementById('back')
const key = 'miao.port.save.v1'
const safe = document.getElementById('safe')
bg.style.backgroundImage = 'url("' + media['wide'] + '")'
function browserAudio() {
  let ctx = null,
    now = '',
    song = null,
    vol = 0.6,
    active = true
  const buffers = {},
    when = {}
  function asset(name) {
    const uri = media['sound/' + name + '.mp3']
    if (!uri || !ctx) return Promise.resolve(null)
    if (!buffers[name]) {
      const raw = atob(uri.slice(uri.indexOf(',') + 1))
      const bytes = new Uint8Array(raw.length)
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
      buffers[name] = new Promise((resolve) => {
        try {
          ctx.decodeAudioData(
            bytes.buffer,
            (b) => resolve(b),
            () => resolve(null)
          )
        } catch (err) {
          resolve(null)
        }
      })
    }
    return buffers[name]
  }
  function play(buffer, loop, amount) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.loop = loop
    gain.gain.value = amount
    source.connect(gain)
    gain.connect(ctx.destination)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
    }
    source.start()
    return { source, gain }
  }
  return {
    unlock() {
      try {
        if (!ctx) {
          const Audio = window.AudioContext || window.webkitAudioContext
          if (!Audio) return
          ctx = new Audio()
        }
        active = true
        if (ctx.state !== 'running') ctx.resume().catch(() => {})
      } catch (err) {}
    },
    sfx(name) {
      if (!ctx || !active) return
      const stamp = performance.now()
      if (when[name] && stamp - when[name] < (delay[name] || 85)) return
      when[name] = stamp
      asset(name).then((b) => {
        if (b && active && performance.now() - stamp < 800) play(b, false, volume[name] || 0.91)
      })
    },
    music(name, v) {
      if (!ctx) return
      vol = v
      if (name === now) {
        if (song) song.gain.gain.setTargetAtTime(v, ctx.currentTime, 0.08)
        return
      }
      if (song) {
        song.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.035)
        song.source.stop(ctx.currentTime + 0.15)
        song = null
      }
      now = name
      if (!name) return
      active = true
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
      asset(name).then((b) => {
        if (!b || now !== name || song || !active) return
        song = play(b, true, vol)
      })
    },
    suspend() {
      active = false
      if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {})
    }
  }
}
const game = new Game(
  Object.assign(
    {
      canvas,
      source: (file) => media[file],
      image: () => new Image(),
      read() {
        return localStorage.getItem(key)
      },
      write(s) {
        localStorage.setItem(key, s)
        return true
      },
      vibrate(strong) {
        if (navigator.vibrate && navigator.maxTouchPoints > 0) navigator.vibrate(strong ? 24 : 10)
      }
    },
    browserAudio()
  )
)
let id = null
function reset() {
  id = null
  game.cancel()
}
function fit() {
  reset()
  const width = window.innerWidth,
    h = window.innerHeight
  const w = Math.min(width, Math.round(h * 0.61))
  canvas.style.width = w + 'px'
  canvas.style.height = h + 'px'
  const cs = getComputedStyle(safe)
  game.resize(
    w,
    h,
    window.devicePixelRatio || 1,
    parseFloat(cs.paddingTop) || 0,
    parseFloat(cs.paddingBottom) || 0
  )
}
function point(e) {
  const box = canvas.getBoundingClientRect()
  return [e.clientX - box.left, e.clientY - box.top]
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  if (id !== null || e.button !== 0) return
  id = e.pointerId
  try {
    canvas.setPointerCapture(id)
  } catch (err) {}
  game.down(...point(e))
})
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== id) return
  e.preventDefault()
  game.move(...point(e))
})
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerId !== id) return
  e.preventDefault()
  game.up(...point(e))
  id = null
})
canvas.addEventListener('pointercancel', (e) => {
  if (e.pointerId === id) reset()
})
canvas.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === id) reset()
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
  if ([' ', 'Escape', 'Enter', '1', '2', '3', 'p', 'P', 's', 'S', 'm', 'M'].includes(e.key)) {
    e.preventDefault()
    game.key(e.key)
  }
})
function hide() {
  reset()
  game.hide()
}
function show() {
  if (!document.hidden) game.show()
}
window.addEventListener('resize', fit)
window.addEventListener('pagehide', hide)
window.addEventListener('pageshow', show)
document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()))
window.addEventListener('blur', () => {
  if (game.run && game.run.phase === 'play') hide()
})
window.addEventListener('focus', show)
fit()
game.load()
function loop(t) {
  if (!game.hidden) game.frame(t)
  window.requestAnimationFrame(loop)
}
window.requestAnimationFrame(loop)
