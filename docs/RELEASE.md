# Testing, releasing and running Ascend

Written for a first-time app developer. Prices checked in December 2026.

## 1. Try it on your phone today (free)

1. Install **Node.js** (LTS) on your computer.
2. In this folder run `npm install`, then `npx expo start`.
3. Install **Expo Go** from the App Store (iPhone) or Play Store (Android).
4. iPhone: open the Camera app and scan the QR code. Android: scan it inside Expo Go.
   Phone and computer must be on the same Wi-Fi (or run `npx expo start --tunnel`).

This works on an iPhone **without** the App Store listing and without any Apple account. Expo Go runs your code inside its own approved app. Purchases stay in test mode here.

## 2. Ways to test on iPhone

| Option | Cost | Needs | Good for |
|---|---|---|---|
| **Expo Go** (above) | Free | Nothing extra | Daily testing, showing friends on your Wi-Fi |
| **Web version in Safari** (`npx expo start --web`, or host the `dist` folder) | Free | A free host (Netlify, Vercel, GitHub Pages) | Sharing a link with anyone; "Add to Home Screen" |
| **Xcode free provisioning** | Free | A Mac, a USB cable, a free Apple ID | Installing a real build on your own iPhone. It expires after 7 days and only works on your devices |
| **TestFlight** | Apple Developer Program, $99/year | `npx eas-cli build -p ios` then `npx eas-cli submit -p ios` | Real app on up to 10,000 testers, real in-app purchases in sandbox |
| **EAS internal distribution (ad hoc)** | $99/year (same account) | Register each iPhone's UDID | Installing on up to 100 specific iPhones by link |

Recommended path: Expo Go now, then TestFlight when you buy the Apple account.

Android is easier: `npx eas-cli build -p android --profile preview` gives an `.apk` you can install on any Android phone for free.

## 3. Turn on the online leaderboard (free)

1. Create a free account at supabase.com and a new project.
2. Open the SQL editor, paste `supabase/schema.sql`, run it.
3. Copy the Project URL and the anon public key into a file called `.env` in this folder:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

4. Restart `npx expo start`. The Stats screen now shows the world ranking, and each puzzle shows "Solved by N players".

Notes: the free plan pauses a project after 1 week with no activity (any player opening the app counts as activity). Anyone who reverse-engineers the app could post fake scores; the SQL has basic limits. Stronger anti-cheat (server-side checks, sign-in) can come later.

## 4. Turn on real purchases

1. Apple: join the Apple Developer Program ($99/year), accept the Paid Apps agreement, add bank and tax details, enrol in the **App Store Small Business Program** (15% fee instead of 30%).
2. Google: Play Console ($25 once), set up a payments profile. Google takes 15% on the first $1M per year.
3. Create 10 **non-consumable** products in both stores: `god_set_01` at ₹100 and `god_set_02` … `god_set_10` at ₹10.
4. Install `expo-iap`, replace the two functions in `src/services/purchases.ts` with real store calls, set `PURCHASE_MODE = 'store'`.
5. Purchases need a development or TestFlight build (not Expo Go).

## 5. What you need, free vs paid

| Need | Free option | Paid (when you grow) |
|---|---|---|
| Code hosting | GitHub (private repo) | – |
| Testing on phones | Expo Go, Android APK, Xcode free provisioning | TestFlight (part of Apple $99/year) |
| Cloud builds | EAS free: 15 Android + 15 iOS builds a month | EAS Starter $19/month |
| Saving progress | On the phone (already built in) | – |
| Leaderboard, "solved by N", stats | Supabase free: 500 MB database, 50,000 monthly users, 2 projects | Supabase Pro $25/month (no pausing, backups) |
| Payments | Built into the App Store and Play Store, no extra service | Optional helper services such as RevenueCat |
| Publishing on Android | – | Google Play $25 once |
| Publishing on iPhone | – | Apple Developer $99 every year |
| Privacy policy page (stores require it) | GitHub Pages or a free Notion page | – |

Smallest cost to launch on both stores: **$25 once + $99 per year** (about ₹10,700 in the first year). Everything else can stay free for the first thousands of players.
