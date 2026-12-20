'use strict'

// Native WeChat Mini Game entry point. The visible canvas must be created first.
const canvas = wx.createCanvas()
const { Game } = require('./js/app')
const { nativeSound } = require('./js/speaker')
const STORE = 'miao.port.save.v1'
const audio = nativeSound((fast) => {
  if (fast) {
    try {
      return wx.createInnerAudioContext({ useWebAudioImplement: true })
    } catch (err) {}
  }
  return wx.createInnerAudioContext()
})
const game = new Game(
  Object.assign(
    {
      canvas,
      image: () => wx.createImage(),
      source: (file) => file,
      read: () => wx.getStorageSync(STORE),
      write: (value) => {
        wx.setStorageSync(STORE, value)
        return true
      },
      vibrate(strong) {
        if (!wx.vibrateShort) return
        try {
          wx.vibrateShort({ type: strong ? 'medium' : 'light', fail() {} })
        } catch (err) {}
      }
    },
    audio
  )
)

function fit() {
  let win
  try {
    win = wx.getWindowInfo()
  } catch (err) {
    win = wx.getSystemInfoSync()
  }
  const w = win.windowWidth || win.screenWidth,
    h = win.windowHeight || win.screenHeight
  const safe = win.safeArea
  let top = safe && Number.isFinite(safe.top) ? safe.top : win.statusBarHeight || 0
  const bottom = safe && Number.isFinite(safe.bottom) ? Math.max(0, h - safe.bottom) : 0
  try {
    const cap = wx.getMenuButtonBoundingClientRect()
    if (cap && cap.bottom > 0 && cap.bottom < h * 0.33) top = Math.max(top, cap.bottom + 3)
  } catch (err) {}
  game.resize(w, h, win.pixelRatio || 1, top, bottom)
}
let pointer = null,
  visible = true
function match(touches) {
  if (!pointer || !touches) return null
  for (let i = 0; i < touches.length; i++) if (touches[i].identifier === pointer.id) return touches[i]
  return null
}
function xy(p) {
  return [Number.isFinite(p.clientX) ? p.clientX : p.pageX, Number.isFinite(p.clientY) ? p.clientY : p.pageY]
}
function cancel() {
  pointer = null
  game.cancel()
}
wx.onTouchStart((ev) => {
  if (pointer || !visible) return
  const first = (ev.changedTouches || ev.touches || [])[0]
  if (!first) return
  const coords = xy(first)
  pointer = { id: first.identifier, coords }
  game.down(coords[0], coords[1])
})
wx.onTouchMove((ev) => {
  const touch = match(ev.changedTouches) || match(ev.touches)
  if (!touch) return
  const point = xy(touch)
  if (!Number.isFinite(point[0]) || !Number.isFinite(point[1])) return
  pointer.coords = point
  game.move(point[0], point[1])
})
wx.onTouchEnd((ev) => {
  if (!pointer) return
  const t = match(ev.changedTouches)
  if (!t && match(ev.touches)) return
  const end = t ? xy(t) : pointer.coords
  const pos = Number.isFinite(end[0]) && Number.isFinite(end[1]) ? end : pointer.coords
  pointer = null
  game.up(pos[0], pos[1])
})
wx.onTouchCancel(cancel)
wx.onHide(() => {
  visible = false
  cancel()
  game.hide()
})
wx.onShow(() => {
  visible = true
  game.show()
})
if (wx.onWindowResize)
  wx.onWindowResize(() => {
    cancel()
    fit()
  })
if (wx.onAudioInterruptionBegin)
  wx.onAudioInterruptionBegin(() => {
    cancel()
    game.hide()
  })
if (wx.onAudioInterruptionEnd)
  wx.onAudioInterruptionEnd(() => {
    if (visible) game.show()
  })
// The OS menu is the only way to share. The game never initiates a share itself.
if (wx.onShareAppMessage)
  wx.onShareAppMessage(() => {
    const best = Math.max.apply(null, game.profile.best)
    return {
      title: best ? '我在喵王别眨眼守出了 ' + best + ' 分，轮到你啦！' : '盯一眼就开工，你能守住五波鼠船吗？',
      imageUrl: 'art/invite.jpg'
    }
  })
if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: false, fail() {} })
fit()
game.load()
function frame() {
  if (visible) game.frame(Date.now())
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
