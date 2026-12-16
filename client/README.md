# CALFIT mobile app

Expo SDK 58, React Native, TypeScript. One app for gym owners, trainers and members, on the `/api/v1` backend.

## Run it

```bash
npm install
cp .env.example .env        # set EXPO_PUBLIC_API_URL, or leave it empty for port 3000 on this computer
npx expo run:android        # builds and installs the dev build; needs the Android SDK and a phone or emulator
npm start                   # later runs: Metro only
```

Expo Go (`npx expo start --go`) is fine for a quick look, but push notifications and opening the front-desk QR from the phone's own camera need the dev build.

## Signing in

Google is the only way in. A mobile number is optional: it can be added any time from Account (or Gyms), confirmed with an SMS code. Until then, gym invitations made for that number do not show up and fee reminders cannot reach the person.

- **Expo Go** cannot run Google's native sign-in, so in development it shows a **Test account** field instead and sends a test token. The backend must run with `GOOGLE_TOKEN_VERIFIER=fake` (development only; it refuses to start with it in production). The same test account name always gives the same account.
- **Development and release builds** show the real Google account picker. They need `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, and an Android OAuth client in Google Cloud Console for this app's package name and signing SHA-1 (`eas credentials`). Set `EXPO_PUBLIC_GOOGLE_SIGN_IN=fake` to use test accounts in a development build as well.

To work without the backend, run `npm run mock`. It keeps its data in memory on port 3000 and accepts the code `123456` for every number. A test account named after one of these numbers is that person, already verified:

| Test account | Person |
|---|---|
| 9000000001 | Owner |
| 9000000002 | Trainer |
| 9000000003 | Member |
| 9000000005 | Owner of a read-only gym |
| any other name | New person without a phone. Adding 9000000004 picks up a trainer invitation |

## Settings

Copy these from `.env.example`.

| Variable | Needed for |
|---|---|
| `EXPO_PUBLIC_API_URL` | Every release build |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google sign-in in every build except Expo Go |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `GOOGLE_IOS_URL_SCHEME` | Google sign-in on iOS |
| `EXPO_PUBLIC_EAS_PROJECT_ID`, `GOOGLE_SERVICES_JSON` | Push notifications. Without them the app runs without push. |
| `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL` | Links on the sign-in screen |

## Structure

```
src/
  app/          routes (expo-router), one file per screen
    (auth)/     Google sign-in
    (setup)/    profile and guardian consent
    member/ trainer/ owner/    one tab bar per role
  features/     parts shared by a few screens (check-in, gym, members, fees, training, account)
  components/   the design kit
  api/          typed routes, one file per area, plus the client
  state/        session, selected gym and role, toasts
  lib/          dates (IST), money, phone numbers, QR and GPS, streaks, validation
  theme/        every colour, size and font
dev/            mock API
scripts/        API type sync and contract check
tests/          unit tests
```

**Navigation.** `src/app/_layout.tsx` picks one of three groups from the session and `profileNextStep`: sign-in, setup, or the app. `src/app/index.tsx` then opens the home of the selected role. A new route must be added to the list in `_layout.tsx`, or it does not render.

**Server data** lives in TanStack Query. Zustand holds only the session, the selected gym and role, and toasts. Tokens are in the secure store.

**Requests** go through `src/api/client.ts`. A refresh ends both old tokens, and reusing a refresh token ends every session, so `auth-fetch.ts` runs one refresh at a time and retries the waiting requests with the new token.

**Subscription.** `useAccess()` says whether the current gym accepts changes. `WriteButton` and `AccessBanner` use it for read-only and suspended gyms. Check-in stays open in a read-only gym.

**Check-in.** `bestFix` in `src/lib/check-in.ts` waits for a GPS reading that is recent and accurate to 100 m, the limit the server uses.

## Keep the API types in step

```bash
npm run api:sync     # regenerates src/api/openapi.d.ts from docs/openapi-spec.json
npm run api:check    # checks the hand-written response types against the samples in docs/
```

The specification describes requests but few response bodies, so `src/api/types.ts` is written by hand.

## Checks

```bash
npm run typecheck && npm test && npm run api:check
```
