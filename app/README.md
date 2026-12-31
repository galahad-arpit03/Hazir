# Hazir app

The Hazir mobile and web app. It runs on sample data with no backend; see the [build plan](../README.md#18-build-plan).

## Run it

Needs Node 22.18 or a newer even-numbered release.

```bash
npm install
npm run web        # in the browser, http://localhost:8081
npm run android    # on an Android phone or emulator
npm run typecheck
npm run lint
npm test
```

## Sample accounts

Open one from the sign-in screen, or directly with `/?as=student`, `warden`, `admin` or `platform`. To try the full sign-in, use a sample email such as `asha@example.com` and the code `123456`.

More students: `rohan@example.com` is under 18 and lives in a hostel without gate scans; `priya@example.com` (roll number `CS2402`) can receive a room swap; `tara@example.com` has a bed but is not checked in yet.

The sample warden runs two hostels: Ganga, and Kaveri, where curfew is counted at the campus gate and one leave needs a guardian. Roll call can be recorded only after curfew (9:30 pm in Ganga, 10 pm in Kaveri).

The sample admin runs both hostels. In the "All hostels" view, pages that work for one hostel ask which one first. To try a whole institution from the start, choose **Register your institution** on the sign-in screen, approve it as the platform admin, then sign in with the email you gave.

`leena@example.com` is the admin of a second school, Lakeside. Suspend it as the platform admin, then sign in as them to see what a paused institution looks like.

The gate screen opens from a hostel that uses gate scans: **Hostels → Ganga Hostel → Open the gate screen**.

Sample invitation codes: `JOIN-STUDENT`, `JOIN-WARDEN` and `JOIN-EXPIRED`.

Changes stay on the device until the next day. **Profile → Reset sample data** starts again.

## Where things are

```
src/
  app/          Screens; every file is a route. (app)/ needs sign-in
  components/   Design system (ui/, adapted from StayWise), menus, shared frames
  data/         Types, sample data and the store. Rules are plain tested functions:
                logic.ts (accounts), student.ts (student life),
                warden.ts (running a hostel), admin.ts (running an
                institution), platform.ts (the Hazir team), import.ts (Excel lists)
  i18n/         English and Hindi text
  lib/          Sections each role can open, boundary shapes, files
  theme/        Colours, type and spacing
```

- **Adding a screen:** create its file in `src/app/(app)/` and export it with `forRoles({ warden: MyScreen })`. Roles share addresses such as `/leave` but see different screens. An admin sees the warden's screen where there is no admin one. Add its menu entry in `lib/sections.ts`.
- **Adding text:** add the key to both languages in `src/i18n/`. A missing Hindi key fails the typecheck.
- **Not real yet:** the boundary plan (an invented drawing, not a map), location, phone settings, QR codes and scans, invitation codes and message sending are pretend, and are marked "Sample only" on screen. Photos added in a browser last until the page is reloaded. The settings for silent phones and history days are saved but do nothing yet.
- **Excel:** import reads CSV files or cells pasted from Excel; `.xlsx` files are not read yet. Lists are saved as CSV, which Excel opens.
- **Backend later:** screens change data only through `data/store.tsx`; each action in the rule files (`student.ts`, `warden.ts`, `admin.ts`, `platform.ts`, `import.ts`) becomes one backend call in Phase 6. The role checks in the app are for convenience; the server must enforce them.
