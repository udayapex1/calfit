# CALFIT owner dashboard

The website where gym owners run their gym: members, join requests, attendance, fees and payments, WhatsApp fee reminders, trainers, workout and diet plans, notices, lifts, gym settings and the check-in QR screen.

It is a static site (Vite + React). It talks to the same API as the app (`https://calfit-r7ro.onrender.com`). Owners sign in with Google.

## Run it on your computer

```bash
cd gym_dashboard
npm install
npm run dev          # http://localhost:5173
```

`npm run dev` uses `.env.development`, which points to a local API on port 3000. To use the live API instead, run `VITE_API_URL=https://calfit-r7ro.onrender.com npm run dev`.

In dev mode the login page also shows a "Dev sign-in" box. It only works with a local server that has `GOOGLE_TOKEN_VERIFIER=fake`. It is never in the built site.

## Build

```bash
npm run build        # type check, then the site in dist/
```

`dist/` is the whole website: `index.html`, `favicon.svg` and `assets/`. Pages use `#/` links (like `/#/members`), so the host needs no rewrite rules.

## Put it online (one time)

### 1. Pick the address

For example `dashboard.calfit.callora.co.in`. Below, replace it with yours.

### 2. Host the files

**Hostinger (where the product site is):**

1. hPanel → Domains → Subdomains → create `dashboard.calfit` (under `callora.co.in`).
2. File Manager → open the subdomain's folder (for example `public_html/dashboard.calfit`).
3. Upload everything inside `dist/` (not the `dist` folder itself).
4. hPanel → Security → SSL → turn SSL on for the subdomain.

**Or Cloudflare Pages / Vercel / Netlify:** build command `npm run build`, output folder `dist`, root folder `gym_dashboard`. Then add the custom domain in their settings and the DNS record they show you.

### 3. Let the API accept the site (Render)

Render → calfit service → Environment → add:

```
WEB_ORIGINS=https://dashboard.calfit.callora.co.in
```

Save. Render restarts the server. Without this, the browser blocks every call and sign-in fails.

### 4. Let Google sign-in work on the site

Google Cloud Console → APIs & Services → Credentials → the **Web client** used by CALFIT (ID starts with `839826826286-oo1v…`) → **Authorized JavaScript origins** → add:

```
https://dashboard.calfit.callora.co.in
http://localhost:5173
```

Save. It can take a few minutes to work.

## Updating the site

1. `npm run build`
2. Upload the new `dist/` contents (replace the old files). With Cloudflare Pages or Vercel, pushing to GitHub does it.

## Settings

| File | What |
|---|---|
| `.env` | Built site: `VITE_API_URL` (the API) and `VITE_GOOGLE_CLIENT_ID` (the public Google web client ID). Public values only. |
| `.env.development` | `npm run dev`: the local API. |

If the API address changes, change `VITE_API_URL` and build again. The security policy inside `index.html` is made from it.

## How it is built

- Shares code with the app: `@shared` is `client/src/api` (sign-in tokens, errors, response types), `@lib` is `client/src/lib` (dates, money, phone numbers).
- The sign-in is kept in the browser's local storage, and tabs share it.
- New accounts finish a short profile (name, username, date of birth) before they can create a gym, as in the app.
- Gym photos go straight from the browser to Cloudinary, the same way as in the app.
