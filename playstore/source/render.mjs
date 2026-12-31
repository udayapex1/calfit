// Renders the Play Store pack: six 1080x1920 screenshots, a 1024x500 feature graphic and a 512x512 icon.
// Run from the repo: node playstore/source/render.mjs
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
const img = (p) => `data:image/png;base64,${b64(p)}`
const font = (w, name) => `@font-face{font-family:U;font-weight:${w};src:url(data:font/ttf;base64,${b64(join(fonts, name, `Urbanist_${name}.ttf`))})}`

const C = { ink: '#1B1826', off: '#FBF9F5', lav: '#B7A0FB', pale: '#D9CCFD', soft: '#F0EBF8', acc: '#6A48DD', violet: '#9A7CF5', sun: '#FFE14D' }
const css = `${font(500, '500Medium')}${font(600, '600SemiBold')}${font(700, '700Bold')}${font(800, '800ExtraBold')}
*{margin:0;padding:0;box-sizing:border-box}body{font-family:U;-webkit-font-smoothing:antialiased}`

const icon = img(join(root, 'icon', 'calfit-icon-1024.png'))
const screen = (n) => img(join(root, 'raw-screens', `${n}.png`))

// Light or dark theme for a slide.
const themes = {
  ink: { bg: C.ink, text: '#FFFFFF', sub: 'rgba(255,255,255,.62)', hi: C.lav, glow: 'rgba(154,124,245,.55)', glow2: 'rgba(183,160,251,.22)', pill: 'rgba(255,255,255,.08)', pillText: '#fff' },
  lav: { bg: C.lav, text: C.ink, sub: 'rgba(27,24,38,.66)', hi: '#FFFFFF', glow: 'rgba(255,255,255,.55)', glow2: 'rgba(106,72,221,.35)', pill: 'rgba(27,24,38,.1)', pillText: C.ink },
  soft: { bg: C.soft, text: C.ink, sub: 'rgba(27,24,38,.6)', hi: C.acc, glow: 'rgba(183,160,251,.75)', glow2: 'rgba(255,225,77,.45)', pill: '#FFFFFF', pillText: C.ink },
}

const slides = [
  { file: '01-home', shot: 'home', theme: 'ink', tag: 'Your gym, in your pocket', head: ['Show up.', '<em>Stack days.</em>'], sub: 'Check in, keep your streak alive and see what your gym is up to.' },
  { file: '02-circle', shot: 'circle', theme: 'lav', tag: 'Circles', head: ['Never train', '<em>alone</em> again'], sub: 'Keep a homie streak with your gym friends. Everyone in, every day.' },
  { file: '03-aura', shot: 'aura', theme: 'soft', tag: 'Aura board', head: ['Climb your', "gym's <em>Aura</em> board"], sub: 'Streaks, check-ins and PRs earn you a spot on the podium.' },
  { file: '04-profile', shot: 'me', theme: 'ink', tag: 'Your profile', head: ['Every PR,', '<em>saved.</em>'], sub: 'Your records, best streak and progress, all in one place.' },
  { file: '05-community', shot: 'community', theme: 'lav', tag: 'Community', head: ['One gym.', '<em>One crew.</em>'], sub: 'Gym chat, pinned notices and updates from the owner.' },
  { file: '06-plan', shot: 'plan', theme: 'soft', tag: 'Trainer plans', head: ['Plans straight', 'from your <em>trainer</em>'], sub: 'Workouts and diets made for you, with notes from your coach.' },
]

const phone = (src, w) => `<div class="phone" style="width:${w}px"><img src="${src}"/></div>`
const phoneCss = (w) => {
  const r = Math.round(w * 0.12)
  return `.phone{position:relative;padding:${Math.round(w * 0.022)}px;border-radius:${r}px;background:#0E0C14;
  box-shadow:0 0 0 ${Math.max(2, Math.round(w * 0.004))}px #3A3546 inset,0 ${Math.round(w * 0.06)}px ${Math.round(w * 0.14)}px rgba(20,12,48,.38),0 ${Math.round(w * 0.012)}px ${Math.round(w * 0.03)}px rgba(20,12,48,.25)}
  .phone img{display:block;width:100%;border-radius:${r - Math.round(w * 0.022)}px}
  .phone:after{content:'';position:absolute;top:${Math.round(w * 0.045)}px;left:50%;width:${Math.round(w * 0.035)}px;height:${Math.round(w * 0.035)}px;margin-left:-${Math.round(w * 0.0175)}px;border-radius:50%;background:#0E0C14;box-shadow:0 0 0 2px #26222F}`
}

const slideHtml = (s) => {
  const t = themes[s.theme]
  const W = 700
  return `<!doctype html><html><head><style>${css}${phoneCss(W)}
  body{width:1080px;height:1920px;overflow:hidden;background:${t.bg};position:relative;color:${t.text}}
  .g1{position:absolute;width:1100px;height:1100px;border-radius:50%;left:-10px;top:760px;background:radial-gradient(circle,${t.glow} 0%,transparent 62%)}
  .g2{position:absolute;width:700px;height:700px;border-radius:50%;right:-300px;top:-260px;background:radial-gradient(circle,${t.glow2} 0%,transparent 65%)}
  .ring{position:absolute;width:1300px;height:1300px;border-radius:50%;left:-110px;top:620px;border:2px solid ${t.pill}}
  .top{position:absolute;left:0;right:0;top:118px;text-align:center;padding:0 80px}
  .tag{display:inline-flex;align-items:center;gap:14px;padding:12px 26px 12px 12px;border-radius:999px;background:${t.pill};color:${t.pillText};font-weight:700;font-size:30px;letter-spacing:.2px}
  .tag img{width:44px;height:44px;border-radius:12px}
  h1{margin-top:40px;font-weight:800;font-size:104px;line-height:1.0;letter-spacing:-3px}
  h1 em{font-style:normal;color:${t.hi}}
  p{margin:30px auto 0;max-width:820px;font-weight:500;font-size:38px;line-height:1.3;color:${t.sub};text-wrap:balance}
  .stage{position:absolute;left:0;right:0;top:700px;display:flex;justify-content:center}
  </style></head><body>
  <div class="g1"></div><div class="g2"></div><div class="ring"></div>
  <div class="top"><div class="tag"><img src="${icon}"/>${s.tag}</div>
  <h1>${s.head.join('<br/>')}</h1><p>${s.sub}</p></div>
  <div class="stage">${phone(screen(s.shot), W)}</div>
  </body></html>`
}

const featureHtml = () => `<!doctype html><html><head><style>${css}${phoneCss(250)}
  body{width:1024px;height:500px;overflow:hidden;background:${C.ink};position:relative;color:#fff}
  .g1{position:absolute;width:900px;height:900px;border-radius:50%;right:-260px;top:-200px;background:radial-gradient(circle,rgba(154,124,245,.6) 0%,transparent 60%)}
  .g2{position:absolute;width:500px;height:500px;border-radius:50%;left:-200px;bottom:-300px;background:radial-gradient(circle,rgba(255,225,77,.14) 0%,transparent 65%)}
  .left{position:absolute;left:64px;top:0;bottom:0;width:470px;display:flex;flex-direction:column;justify-content:center}
  .brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:34px;letter-spacing:2px}
  .brand img{width:58px;height:58px;border-radius:16px}
  h1{margin-top:28px;font-weight:800;font-size:62px;line-height:1.02;letter-spacing:-1.5px}
  h1 em{font-style:normal;color:${C.lav}}
  p{margin-top:20px;font-weight:500;font-size:22px;line-height:1.35;color:rgba(255,255,255,.62)}
  .a{position:absolute;left:560px;top:64px;transform:rotate(-8deg)}
  .b{position:absolute;left:760px;top:120px;transform:rotate(7deg)}
  </style></head><body><div class="g1"></div><div class="g2"></div>
  <div class="left"><div class="brand"><img src="${icon}"/>CALFIT</div>
  <h1>Show up.<br/><em>Stack days.</em></h1><p>Streaks, circles and your whole gym in one app.</p></div>
  <div class="a">${phone(screen('home'), 250)}</div><div class="b">${phone(screen('aura'), 250)}</div>
  </body></html>`

const iconHtml = () => `<!doctype html><html><head><style>*{margin:0}body{width:512px;height:512px;overflow:hidden}img{width:512px;height:512px;display:block}</style></head><body><img src="${icon}"/></body></html>`

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const page = await browser.newPage()
const shoot = async (html, w, h, out) => {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: join(root, out), type: 'png', omitBackground: false })
  console.log('wrote', out)
}
for (const s of slides) {
  await shoot(slideHtml(s), 1080, 1920, `screenshots/${s.file}.png`)
}
await shoot(featureHtml(), 1024, 500, 'feature-graphic/calfit-feature-1024x500.png')
await shoot(iconHtml(), 512, 512, 'icon/calfit-icon-512.png')
await browser.close()
