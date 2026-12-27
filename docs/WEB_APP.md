# Ascend as a home screen app (iPhone and Android, no App Store)

The web build is a full "home screen app" (a PWA): its own icon, opens full screen,
works offline, and saves progress on the phone. No App Store, Apple account or fee.

## Install on iPhone
1. Open the app's web address in **Safari**.
2. Tap **Share** (square with an arrow) → **Add to Home Screen** → **Add**.
3. Open Ascend from the new icon. It runs full screen and works without internet.

(Android: open in Chrome → menu ⋮ → **Install app** / **Add to Home screen**.)

Progress is stored on the phone, inside the home screen app. Deleting the icon deletes progress.

## Build
```bash
npm run build:web                                   # site at the root of a domain
EXPO_BASE_URL=/sudoku-ascend npm run build:web      # site in a sub-folder (GitHub Pages)
```
The result is the `dist/` folder: plain static files that any web host can serve.

## Free hosting options
| Host | Cost | What becomes public |
|---|---|---|
| GitHub Pages (`.github/workflows/web-app.yml`) | Free for **public** repos | The source code (repo must be public) and the game |
| Cloudflare Pages / Netlify / Vercel | Free tier, repo can stay private | Only the built game files |

Whatever the host, anyone with the link can open and play the game, and the built
JavaScript can be read by anyone (true of every website).

## Limits
- Apple's in-app purchases don't work in web apps. GOD levels stay in test mode until
  a web payment service (e.g. Razorpay for UPI/cards) is added.
