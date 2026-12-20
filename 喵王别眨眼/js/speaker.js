'use strict'

// Keep all audio local, and limit the number of native sound players on old phones.
const delay = { arrow: 240, sink: 130, hurt: 160, tap: 42, warn: 300, heal: 185, boom: 100 }
const volume = {
  arrow: 0.51,
  tap: 0.92,
  catch: 0.69,
  hire: 0.76,
  boom: 0.68,
  cannon: 0.76,
  sink: 0.79,
  warn: 0.78,
  volley: 0.9
}
function nativeSound(make) {
  let music = null,
    track = '',
    slots = [],
    last = {}
  function dispose(audio) {
    if (!audio) return
    try {
      audio.stop()
      audio.destroy()
    } catch (err) {}
  }
  function create(name, loop, vol) {
    try {
      const player = make(!loop)
      player.loop = loop
      player.volume = vol
      if (player.onError) player.onError(() => {})
      player.src = 'sound/' + name + '.mp3'
      return player
    } catch (err) {
      return null
    }
  }
  function play(id) {
    const now = Date.now()
    if (last[id] && now - last[id] < (delay[id] || 85)) return
    last[id] = now
    let item = slots.find((a) => a.id === id)
    try {
      if (item) {
        item.audio.stop()
      } else {
        if (slots.length >= 9) {
          slots.sort((a, b) => a.time - b.time)
          dispose(slots.shift().audio)
        }
        const audio = create(id, false, volume[id] || 0.91)
        if (!audio) return
        item = { id, audio }
        slots.push(item)
      }
      item.time = now
      item.audio.play()
    } catch (err) {}
  }
  function tune(name, vol) {
    try {
      if (name === track && music) {
        music.volume = vol
        return
      }
      dispose(music)
      music = null
      track = name
      if (!name) return
      music = create(name, true, vol)
      if (music) music.play()
    } catch (err) {}
  }
  function suspend() {
    tune('', 0)
    slots.forEach((a) => dispose(a.audio))
    slots = []
    last = {}
  }
  return { sfx: play, music: tune, suspend, unlock() {} }
}
module.exports = { nativeSound, delay, volume }
