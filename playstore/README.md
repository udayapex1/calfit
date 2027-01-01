# CALFIT – Google Play listing assets

| Play Console field | File | Size |
|---|---|---|
| App icon | `icon/calfit-icon-512.png` | 512 × 512 |
| Feature graphic | `feature-graphic/calfit-feature-1024x500.png` | 1024 × 500 |
| Phone screenshots (upload in this order) | `screenshots/01-home.png` … `06-plan.png` | 1080 × 1920 |

- `linkedin/calfit-linkedin-company-1128x191.png`: LinkedIn company page cover. `linkedin/calfit-linkedin-profile-1584x396.png`: personal profile cover. Both at twice the size for sharp screens.
- `icon/calfit-icon-1024.png`: full-size logo (same as `client/assets/icon.png`).
- `raw-screens/`: unframed app screens (1236 × 2676), demo data only. Includes spare screens (`chat`, `plans`).
- `source/render.mjs`: rebuilds everything from `raw-screens/`. Edit the headlines in `slides` and run:
  `PUPPETEER_PATH=<puppeteer-core dir> node playstore/source/render.mjs` (needs Google Chrome).

All names, gyms and numbers in the screens are made-up demo data.
