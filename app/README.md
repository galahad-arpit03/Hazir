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

More students: `rohan@example.com` is under 18 and lives in a hostel without gate scans; `priya@example.com` (roll number `CS2402`) can receive a room swap.

Sample invitation codes: `JOIN-STUDENT`, `JOIN-WARDEN` and `JOIN-EXPIRED`.

Changes stay on the device until the next day. **Profile → Reset sample data** starts again.

## Where things are

```
src/
  app/          Screens; every file is a route. (app)/ needs sign-in
  components/   Design system (ui/, adapted from StayWise), menus, shared frames
  data/         Types, sample data and the store. Rules are plain tested functions:
                logic.ts (accounts), student.ts (student life)
  i18n/         English and Hindi text
  lib/          Sections each role can open
  theme/        Colours, type and spacing
```

- **Adding a screen:** create its file in `src/app/(app)/` and export it with `forRoles({ warden: MyScreen })`. Roles share addresses such as `/leave` but see different screens. Then remove the `phase` from its entry in `lib/sections.ts`.
- **Adding text:** add the key to both languages in `src/i18n/`. A missing Hindi key fails the typecheck.
- **Not real yet:** location, phone settings, QR scans and message sending are pretend, and are marked "Sample only" on screen. Photos added in a browser last until the page is reloaded.
- **Backend later:** screens change data only through `data/store.tsx`; each action in `student.ts` becomes one backend call in Phase 6. The role checks in the app are for convenience; the server must enforce them.
