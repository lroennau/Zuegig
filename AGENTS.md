This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

---

## Project: Zügig

Crowdsourced train tracking: riders enter their train number; the app shares their position anonymously, shows all trains on a live map, counts fellow riders and lets everyone post status reports (crowded coach, bistro closed, …). A travel diary is recorded **on the device only**. Rebuilt from the SwiftUI app `lroennau/Zugortung` with the architecture of `lroennau/windschatten`. See `README.md` and `docs/ARCHITEKTUR.md`.

### Conventions

- **UI text in German**, code and comments in English. TypeScript strict, relative imports.
- **Platform files:** `TrainMap.native.tsx` (react-native-maps) vs. `TrainMap.tsx` (web, Leaflet); same for `alarm/notify(.native).ts`, `sync/firebaseAuth(.native).ts`, `location/background(.native).ts`, `location/foreground(.native).ts`, `components/InstallHint(.native).tsx`, `components/LocationHelp(.native).tsx`. Shared props/types in `*.types.ts`.
- **Pure logic stays React-Native-free** (`src/geo`, `src/lib`, `src/location/fixProcessor|trackingController|locationBus`, `src/sync/demoData|demoSim|demoTransport`) so Vitest can run it in Node.
- **Backend access only through `TrainTransport`** (`src/sync/types.ts`); UI code never talks to Firebase directly. The diary never goes through a transport: it lives in `src/state/diary.tsx` (AsyncStorage / localStorage).
- **Data from other devices is untrusted:** run it through `decodePositions` / `decodeReport`. Web markers are HTML – escape every string.
- **Keep limits in sync:** `src/lib/trainNumber.ts` (train key pattern), `src/lib/reports.ts` (`REPORT_LIMITS`, categories in `src/types.ts`) and `firebase/database.rules.json`.
- **Demo:** `DemoTransport` simulates trains, riders, reports and my own position. `src/sync/demo.test.ts` guards the timing (my train stops at a signal a few minutes after start) – re-check `phase` in `demoData.ts` when changing ICE 1001.
- **Development builds** (`expo-dev-client`, background location, notifications; see `docs/ENTWICKLUNGS-BUILD.md`). Keep the app usable in Expo Go and on the web; features needing a development build must degrade gracefully.
- **Background location:** task defined at module load (`src/location/background.native.ts`, imported first in `src/app/_layout.tsx`); start/stop only through the tracking controller.
- **Location in browsers:** never trust `navigator.permissions` for geolocation; only a `PERMISSION_DENIED` error counts as refused.
- **Installable web app:** `public/` holds `index.html`, `manifest.webmanifest` and icons; regenerate icons with `python3 scripts/make-web-icons.py` after changing `assets/icon.png`. No service worker on purpose. Keep the display on with `useKeepScreenOn`.
- **Map tiles:** `EXPO_PUBLIC_TILE_URL` (Geoapify) for web (`CachedTileLayer`) and apps (`UrlTile`). Keep the attribution visible; a new provider means updating `LEGAL_SETTINGS.webMapProvider`.
- **Hosting ignore list:** never add `node_modules` to `hosting.ignore` in `firebase.json`.
- **Legal texts:** `src/legal/content.ts` / `operator.ts`. Whenever the app collects new data or uses a new service, update the privacy text and `LEGAL_SETTINGS.updated`. The Android background disclosure lives in `src/location/disclosure.ts` (tests guard Google Play wording).
- **Native config only via `app.json` and config plugins** (`plugins/`).
- Tuning constants live in `src/config.ts` (`TRIP`). Secrets: Firebase values go into `.env.local` (git-ignored).

### Checks before declaring work done

```bash
npm run typecheck
npm run lint
npm test
npx expo export --platform web   # bundles the web app
npx expo export --platform ios   # bundles the iOS JS (catches native-only import errors)
```

Update `CHANGELOG.md` and the relevant file in `docs/` when behaviour changes.
