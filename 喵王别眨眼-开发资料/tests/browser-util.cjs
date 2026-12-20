'use strict'
const { chromium } = require('playwright')
const path = require('node:path'),
  fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const out = path.resolve(__dirname, '../检查')
const filename = path.resolve(__dirname, '../../喵王别眨眼-点我试玩.html')
const url = pathToFileURL(filename).href
const bin = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find((p) => p && fs.existsSync(p))
async function browser() {
  return chromium.launch({
    executablePath: bin,
    headless: true,
    args: ['--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding']
  })
}
async function record(page, name, full = false, high = false) {
  const opts = { path: path.join(out, name + '.png'), scale: high ? 'device' : 'css' }
  if (full) await page.screenshot(opts)
  else await page.locator('#screen').screenshot(opts)
}
module.exports = { browser, url, filename, record, out }
