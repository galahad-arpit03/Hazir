# Hazir app

The Hazir mobile and web app. It runs on sample data with no backend; see the [build plan](../README.md#18-build-plan).

## Run it

Needs Node 22.18 or a newer even-numbered release.

```bash
npm install
npm run web        # in the browser, http://localhost:8081
npm run android    # on an Android phone or emulator
npm run typecheck
npm test
```

## Sample accounts

Open one from the sign-in screen, or directly with `/?as=student`, `warden`, `admin` or `platform`. To try the full sign-in, use a sample email such as `asha@example.com` and the code `123456`.

Sample invitation codes: `JOIN-STUDENT`, `JOIN-WARDEN` and `JOIN-EXPIRED`.

Changes stay on the device until the next day. **Profile → Reset sample data** starts again.

## Where things are

```
src/
  app/          Screens; every file is a route. (app)/ needs sign-in
  components/   Design system (ui/, adapted from StayWise), menus, shared frames
  data/         Types, sample data, rules (logic.ts, tested) and the store
  i18n/         English and Hindi text
  lib/          Sections each role can open
  theme/        Colours, type and spacing
```

- **Adding a screen:** create its file in `src/app/(app)/`, for example `leave.tsx`. It replaces the "Coming in Phase…" page for that section.
- **Adding text:** add the key to both `en.ts` and `hi.ts`. A missing Hindi key fails the typecheck.
- **Backend later:** screens talk only to `data/store.tsx`, which is where backend calls will go in Phase 6. The role checks in the app are for convenience; the server must enforce them.
