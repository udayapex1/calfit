// Renders the Play Store pack from raw-screens/:
//   six 1080x1920 screenshots (one continuous 6480px scene, sliced), a 1024x500 feature graphic, a 512x512 icon.
// Run from the repo: PUPPETEER_PATH=<puppeteer-core dir> node playstore/source/render.mjs
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(process.env.PUPPETEER_PATH ?? import.meta.url)
const puppeteer = require('puppeteer-core')

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const fonts = join(root, '..', 'client', 'node_modules', '@expo-google-fonts', 'urbanist')
const b64 = (p) => readFileSync(p).toString('base64')
const font = (w, name) => `@font-face{font-family:U;font-weight:${w};src:url(data:font/ttf;base64,${b64(join(fonts, name, `Urbanist_${name}.ttf`))})}`
const icon = `data:image/png;base64,${b64(join(root, 'icon', 'calfit-icon-1024.png'))}`

const SHOTS = ['home', 'circle', 'aura', 'me', 'community', 'plan']
const RAW_W = 1236 // raw screens are 1236 x 2676

// ---------- building blocks ----------
const grain = `url("data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>')}")`

const base = `${font(500, '500Medium')}${font(600, '600SemiBold')}${font(700, '700Bold')}${font(800, '800ExtraBold')}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:U;-webkit-font-smoothing:antialiased;background:#0C0A12;position:relative;overflow:hidden}
${SHOTS.map((s) => `.${s}{background-image:url(data:image/png;base64,${b64(join(root, 'raw-screens', `${s}.png`))});background-repeat:no-repeat}`).join('\n')}
.blob{position:absolute;border-radius:50%;filter:blur(150px)}
.grain{position:absolute;inset:0;background-image:${grain};opacity:.075;mix-blend-mode:overlay;pointer-events:none;z-index:50}
.device{position:absolute;border-radius:96px;padding:13px;
  background:linear-gradient(150deg,#4A4558 0%,#1A1722 22%,#0E0C13 55%,#2B2735 100%);
  box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.22),inset 0 0 0 4px #08070B,
    0 80px 140px -30px rgba(0,0,0,.85),0 40px 80px -40px rgba(140,110,250,.55)}
.device:before,.device:after{content:'';position:absolute;right:-5px;width:5px;border-radius:0 3px 3px 0;background:linear-gradient(90deg,#2B2735,#55506A)}
.device:before{top:300px;height:110px}.device:after{top:450px;height:180px}
.screen{position:relative;border-radius:84px;overflow:hidden;background:#FAF8F5}
.screen .shot{display:block}
.screen:after{content:'';position:absolute;inset:0;background:linear-gradient(125deg,rgba(255,255,255,.10) 0%,rgba(255,255,255,0) 28%);pointer-events:none}
.sb{height:52px;display:flex;align-items:center;justify-content:space-between;padding:6px 46px 0;color:#1B1826;font-weight:700;font-size:25px;position:relative}
.sb i{position:absolute;left:50%;top:14px;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#2C2A3A 0%,#050407 60%);box-shadow:0 0 0 3px #0B0A10}
.float{position:absolute;box-shadow:0 60px 100px -24px rgba(0,0,0,.75),0 0 0 1.5px rgba(255,255,255,.10);overflow:hidden}
.sheet{background-color:#FAF8F5}
.eb{display:flex;align-items:center;gap:18px;font-weight:700;font-size:28px;letter-spacing:7px;color:#CDBEFF}
.eb span{width:56px;height:3px;border-radius:2px;background:linear-gradient(90deg,#B7A0FB,rgba(183,160,251,0))}
.eb img{width:52px;height:52px;border-radius:14px}
h1{margin-top:34px;font-weight:800;font-size:124px;line-height:.98;letter-spacing:-4px;color:#fff}
h1 g{background:linear-gradient(95deg,#F1ECFF 0%,#C6B3FF 40%,#9A7CF5 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{margin-top:30px;max-width:780px;font-weight:500;font-size:38px;line-height:1.32;color:rgba(255,255,255,.62);text-wrap:balance}
`

const statusBar = () => `<div class="sb"><span>9:41</span><i></i><svg width="96" height="24" viewBox="0 0 96 24" fill="#1B1826">
  <rect x="0" y="15" width="5" height="8" rx="1.5"/><rect x="8" y="11" width="5" height="12" rx="1.5"/><rect x="16" y="6" width="5" height="17" rx="1.5"/><rect x="24" y="1" width="5" height="22" rx="1.5"/>
  <path d="M46 21.5l-3.6-4.3a6 6 0 0 1 7.2 0zM39.3 13.9a10.6 10.6 0 0 1 13.4 0l-2 2.4a7.6 7.6 0 0 0-9.4 0zM36.2 10.2a15.4 15.4 0 0 1 19.6 0l-2 2.4a12.3 12.3 0 0 0-15.6 0z"/>
  <rect x="62" y="4" width="29" height="16" rx="4.5" fill="none" stroke="#1B1826" stroke-width="2" opacity=".45"/><rect x="65" y="7" width="21" height="10" rx="2.5"/><rect x="92.5" y="9" width="2.5" height="6" rx="1" opacity=".45"/></svg></div>`

// A phone showing a raw screen. w = device width.
const phone = (shot, { x, y, w = 700, rot = 0 }) => {
  const sw = w - 26
  const sh = Math.round((2676 * sw) / RAW_W)
  return `<div class="device" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${rot}deg)">
    <div class="screen">${statusBar()}<div class="shot ${shot}" style="width:${sw}px;height:${sh}px;background-size:${sw}px auto"></div></div></div>`
}

// A piece of a raw screen, floating. Crop box in raw pixels, shown at width w.
const crop = (shot, [cx, cy, cw, ch], { x, y, w, rot = 0, r = 48, sheet = false, z = 5 }) => {
  const s = w / cw
  return `<div class="float ${shot}${sheet ? ' sheet' : ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${Math.round(ch * s)}px;border-radius:${typeof r === 'number' ? `${r}px` : r};
    background-size:${RAW_W * s}px auto;background-position:${-cx * s}px ${-cy * s}px;transform:rotate(${rot}deg);z-index:${z}"></div>`
}

const plate = (cx, cy, { x, y, d, rot }) => crop('me', [cx - 146, cy - 146, 292, 292], { x, y, w: d, rot, r: '50%' })

const text = ({ eyebrow, head, sub, logo = false }) => `<div style="position:absolute;left:96px;top:150px;width:888px;z-index:10">
  <div class="eb">${logo ? `<img src="${icon}"/>` : '<span></span>'}${eyebrow}</div><h1>${head}</h1><div class="sub">${sub}</div></div>`

// ---------- the six panels ----------
const panels = [
  {
    text: { logo: true, eyebrow: 'CALFIT', head: 'Show up.<br/><g>Stack days.</g>', sub: 'Check in, keep your streak alive and see what your gym is up to.' },
    art: phone('home', { x: 330, y: 650 }) + crop('home', [52, 573, 1132, 491], { x: 40, y: 1540, w: 740, rot: -5, r: 64 }),
  },
  {
    text: { eyebrow: 'CIRCLES', head: 'Never train<br/><g>alone.</g>', sub: 'Keep a homie streak with your gym friends. Everyone in, every day.' },
    art: phone('circle', { x: 350, y: 690, rot: 4 }) + crop('circle', [118, 574, 1000, 1000], { x: 30, y: 1110, w: 600, rot: -6, r: '50%', sheet: true }),
  },
  {
    text: { eyebrow: 'AURA BOARD', head: 'Climb your<br/><g>gym\u2019s board.</g>', sub: 'Streaks and check-ins earn your spot on the podium.' },
    art: phone('aura', { x: 340, y: 660, rot: -3 }) + crop('aura', [16, 500, 1204, 620], { x: 36, y: 1050, w: 800, rot: 3, sheet: true }) +
      crop('aura', [50, 1126, 1136, 294], { x: 300, y: 1520, w: 660, rot: -2, r: 52 }),
  },
  {
    text: { eyebrow: 'PROFILE', head: 'Every PR,<br/><g>on record.</g>', sub: 'Your lifts, best streak and progress, all in one place.' },
    art: phone('me', { x: 350, y: 660, rot: 3 }) + plate(237, 1738, { x: 40, y: 1080, d: 300, rot: -14 }) +
      plate(998, 1738, { x: 110, y: 1430, d: 350, rot: 9 }) + plate(617, 1738, { x: 780, y: 1560, d: 250, rot: -6 }),
  },
  {
    text: { eyebrow: 'COMMUNITY', head: 'One gym.<br/><g>One crew.</g>', sub: 'Gym chat, pinned notices and news from the owner.' },
    art: phone('community', { x: 340, y: 660, rot: -3 }) + crop('community', [52, 545, 1132, 414], { x: 40, y: 1060, w: 760, rot: -4, r: 60 }) +
      crop('community', [20, 1240, 1100, 290], { x: 150, y: 1440, w: 700, rot: 2, sheet: true, r: 40 }),
  },
  {
    text: { eyebrow: 'TRAINER PLANS', head: 'Coached by<br/><g>your trainer.</g>', sub: 'Workouts and diets made for you, with notes from your coach.' },
    art: phone('plan', { x: 330, y: 660, rot: 3 }) + crop('plan', [52, 451, 1132, 249], { x: 40, y: 1110, w: 800, rot: -4, r: 72 }) +
      crop('plan', [52, 1012, 1132, 336], { x: 90, y: 1430, w: 720, rot: 2, r: 64, sheet: true }),
  },
]

// Light across the whole 6480px strip, so the panels read as one scene.
const blobs = [
  [-200, 900, 1100, '#6A48DD', 0.55], [700, -300, 800, '#B7A0FB', 0.28], [1500, 1100, 1000, '#8B6CF0', 0.45],
  [2350, -200, 700, '#F7B5E5', 0.16], [2900, 1000, 1100, '#6A48DD', 0.5], [3900, 200, 800, '#B7A0FB', 0.24],
  [4500, 1100, 1000, '#8B6CF0', 0.45], [5300, -250, 750, '#FFE08A', 0.12], [5800, 1000, 1000, '#6A48DD', 0.5],
].map(([x, y, d, c, o]) => `<div class="blob" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;background:${c};opacity:${o}"></div>`).join('')

const sceneHtml = () => `<!doctype html><html><head><style>${base}
  body{width:6480px;height:1920px}.panel{position:absolute;top:0;width:1080px;height:1920px}</style></head><body>
  ${blobs}
  ${panels.map((p, i) => `<div class="panel" style="left:${i * 1080}px">${text(p.text)}${p.art}</div>`).join('')}
  <div class="grain"></div></body></html>`

const featureHtml = () => `<!doctype html><html><head><style>${base}
  body{width:1024px;height:500px}
  .blob{filter:blur(90px)}
  .eb{font-size:17px;letter-spacing:5px;gap:12px}.eb img{width:40px;height:40px;border-radius:11px}
  h1{font-size:68px;margin-top:20px;letter-spacing:-2px}
  .sub{font-size:21px;margin-top:18px;max-width:430px}
  .device{border-radius:40px;padding:6px}.screen{border-radius:34px}.device:before,.device:after{display:none}
  .sb{height:22px;font-size:11px;padding:3px 20px 0}.sb svg{width:42px}.sb i{width:11px;height:11px;margin-left:-5px;top:6px}
  .float{box-shadow:0 30px 50px -14px rgba(0,0,0,.75),0 0 0 1px rgba(255,255,255,.1)}
  </style></head><body>
  <div class="blob" style="left:520px;top:-260px;width:620px;height:620px;background:#6A48DD;opacity:.6"></div>
  <div class="blob" style="left:-200px;top:240px;width:480px;height:480px;background:#8B6CF0;opacity:.35"></div>
  <div style="position:absolute;left:60px;top:0;bottom:0;width:470px;display:flex;flex-direction:column;justify-content:center;z-index:10">
    <div class="eb"><img src="${icon}"/>CALFIT</div><h1>Show up.<br/><g>Stack days.</g></h1>
    <div class="sub">Streaks, circles and your whole gym in one app.</div></div>
  ${phone('aura', { x: 790, y: 70, w: 270, rot: 7 })}
  ${phone('home', { x: 585, y: 40, w: 290, rot: -5 })}
  ${crop('home', [52, 573, 1132, 491], { x: 500, y: 300, w: 300, rot: -8, r: 26, z: 20 })}
  <div class="grain"></div></body></html>`

// ---------- LinkedIn banners ----------
// Flat and light like the app itself: cream, ink type, the app's avatar colours and a straight home screen.
// k scales everything from the 1128x191 company layout; the text starts at tx, clear of LinkedIn's logo or profile photo.
const bannerHtml = ({ w, h, k, tx, ax }) => {
  const oy = Math.round((h - 191 * k) / 2)
  const av = (t, bg, x, y, s) => `<div style="position:absolute;left:${ax + x * k}px;top:${oy + y * k}px;width:${s * k}px;height:${s * k}px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${s * k * 0.34}px;color:#1B1826">${t}</div>`
  return `<!doctype html><html><head><style>${base}
  body{width:${w}px;height:${h}px;background:#FBF9F5}
  .t{position:absolute;left:${tx}px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;color:#1B1826}
  .t h1{margin:0;font-size:${40 * k}px;line-height:1;letter-spacing:${-1.2 * k}px;color:#1B1826}
  .t p{margin-top:${12 * k}px;font-weight:500;font-size:${16 * k}px;color:#6B6678}
  </style></head><body>
  <div class="t"><h1>Fitness hits different<br/><span style="color:#6A48DD">together.</span></h1><p>Streaks, circles and your whole gym in one app</p></div>
  ${av('IV', '#FFBD59', 0, 70, 40)}${av('AM', '#B5EBC3', 60, 40, 46)}${av('NJ', '#A9CAFF', 40, 120, 38)}${av('DM', '#FFA8F5', 96, 96, 46)}
  <div style="position:absolute;left:${ax + 180 * k}px;top:${oy + 26 * k}px;width:${206 * k}px;height:${h}px;border-radius:${26 * k}px ${26 * k}px 0 0;border:${5 * k}px solid #1B1826;border-bottom:0;overflow:hidden;background:#FBF9F5">
    <div class="home" style="width:100%;height:100%;background-size:100% auto;background-position:0 ${6 * k}px"></div></div>
  </body></html>`
}

// Status bars take the colour of the top of each screen.
const tintStatusBars = () => Promise.all([...document.querySelectorAll('.screen')].map((el) => new Promise((done) => {
  const url = getComputedStyle(el.querySelector('.shot')).backgroundImage.slice(5, -2)
  const img = new Image()
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 1; c.height = 1
    const g = c.getContext('2d'); g.drawImage(img, 30, 8, 1, 1, 0, 0, 1, 1)
    const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
    el.style.background = `rgb(${r},${gr},${b})`; done()
  }
  img.src = url
})))

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const page = await browser.newPage()
const load = async (html, w, h) => {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(tintStatusBars)
}

const names = ['01-home', '02-circle', '03-aura', '04-profile', '05-community', '06-plan']
await load(sceneHtml(), 6480, 1920)
for (const [i, n] of names.entries()) {
  await page.screenshot({ path: join(root, 'screenshots', `${n}.png`), clip: { x: i * 1080, y: 0, width: 1080, height: 1920 } })
  console.log('wrote', `screenshots/${n}.png`)
}
if (process.env.PREVIEW) await page.screenshot({ path: process.env.PREVIEW, clip: { x: 0, y: 0, width: 6480, height: 1920 } })

await load(featureHtml(), 1024, 500)
await page.screenshot({ path: join(root, 'feature-graphic', 'calfit-feature-1024x500.png') })
console.log('wrote feature-graphic/calfit-feature-1024x500.png')

await load(`<!doctype html><style>*{margin:0}body{width:512px;height:512px}img{width:512px;height:512px;display:block}</style><img src="${icon}"/>`, 512, 512)
await page.screenshot({ path: join(root, 'icon', 'calfit-icon-512.png') })
console.log('wrote icon/calfit-icon-512.png')
// LinkedIn: company page cover (1128x191) and personal profile cover (1584x396), at twice the size for sharp screens.
const banners = [
  ['calfit-linkedin-company-1128x191', { w: 1128, h: 191, k: 1, tx: 345, ax: 700 }],
  ['calfit-linkedin-profile-1584x396', { w: 1584, h: 396, k: 1.55, tx: 400, ax: 940 }],
]
for (const [name, o] of banners) {
  await page.setViewport({ width: o.w, height: o.h, deviceScaleFactor: 2 })
  await page.setContent(bannerHtml(o), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: join(root, 'linkedin', `${name}.png`) })
  console.log('wrote', `linkedin/${name}.png`)
}
await browser.close()
