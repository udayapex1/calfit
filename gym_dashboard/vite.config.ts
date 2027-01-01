import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// Types and the sign-in code come from the app (client/src/api), so both always speak the same API.
const shared = fileURLToPath(new URL('../client/src/api', import.meta.url))
const lib = fileURLToPath(new URL('../client/src/lib', import.meta.url))

// A strict Content Security Policy for the built site: only our own code, Google sign-in, the API, Cloudinary and
// Cashfree's checkout (its script, its servers, and the form that takes the owner to its payment page).
function csp(api: string): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com/gsi/client https://sdk.cashfree.com",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style https://sdk.cashfree.com",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https://res.cloudinary.com https://*.googleusercontent.com https://*.cashfree.com",
    `connect-src 'self' ${api} https://api.cloudinary.com https://accounts.google.com/gsi/ https://*.cashfree.com`,
    'frame-src https://accounts.google.com/gsi/ https://*.cashfree.com',
    "base-uri 'self'",
    "form-action 'self' https://*.cashfree.com",
    "object-src 'none'",
  ].join('; ')
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: (html) => html.replace('<!--csp-->', `<meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const api = new URL(env.VITE_API_URL || 'https://api.calfit.co.in').origin
  return {
    base: './',
    plugins: [react(), tailwindcss(), csp(api)],
    resolve: { alias: { '@shared': shared, '@lib': lib } },
    server: { port: 5173, fs: { allow: ['..'] } },
    build: { sourcemap: false, chunkSizeWarningLimit: 900 },
  }
})
