# Hazir Trial

A small app that answers one question: **do real phones notice when a student leaves or enters the hostel and the campus, with the app closed?** It is Phase 5 of the [plan](../README.md#18-build-plan). It has no login and no server.

Target: 90% of crossings caught, and half of them noticed within 10 minutes. The hostel door and the campus gate are scored separately.

## What you need

- One hostel, and its permission
- 15–20 phones of different makers: Xiaomi, Vivo, Oppo, Realme, Samsung, and iPhone if possible
- Volunteers aged 18 or older. Taking part is optional
- Someone at the hostel door and someone at the campus gate, each with a paper register
- 7 days is a good length. Two days is enough for a first look

## Steps

1. **Install.** Send `hazir-trial.apk` to every Android phone, open it and allow the install. Google Play Protect may show a warning, because the app is not from the Play Store.
2. **Mark the boundary, once.** On one phone, choose "I am the organiser". Walk to each corner of the hostel and then the campus, or paste the corners from Google Maps. Check the drawing, then share the setup code with everyone.
3. **Prepare every phone.** Type its number (P01, P02 …), paste the code, make every permission green, agree and start. Keep a private list of who has which number.
4. **Leave the phones alone.** People live as usual. Opening the app to check wakes the phone and makes the result look better than it is.
5. **Write the register.** Every time a volunteer passes, note the phone number, in or out, and the time **from a phone's clock**, not a wall clock.
6. **Collect.** At the end, each person presses "Share the log" and sends the file.
7. **Score.** Put all the files and `register.csv` in one folder, for example `trial-data`, and run `npm run score -- trial-data`.

The register looks like [this example](score/register-example.csv). `place` is `hostel` or `campus`, and `direction` is `in` or `out`.

The score command writes `report.md` (the answer) and `details.csv` (every crossing, for Excel).

For battery use, ask each person on the last day what Settings > Battery shows for Hazir Trial. The limit is about 3% a day.

## What is recorded

Time, metres outside each boundary (capped at 2 km), location accuracy, battery level, phone model and settings. Never the coordinates of the phone, a name or a phone number. Nothing leaves the phone until its owner shares the file.

## How it works

- 100–250 m circles around the shapes wake the app. One reading is then checked against the real shape, with margins of 30, 50 and 75 m at the same time, so one trial compares all three.
- Coming in counts at once. Leaving needs two clear readings, 5 minutes apart.
- Android gives a background task only 15 seconds, so [a small native alarm](modules/second-look) starts the second reading. iPhone follows the location for those minutes instead.
- About every 15 minutes, when the phone allows it, there is one extra check.

| Folder | What is in it |
|---|---|
| `src/rules` | The decisions, as plain functions with tests. Phase 7 can reuse them |
| `src/device` | Background tasks, storage and sharing |
| `src/app` | The three screens |
| `modules/second-look` | The Android alarm |
| `score` | The report |

## Commands

```bash
npm install
npm test
npm run typecheck
npm run lint
npm run apk        # needs the Android SDK; the file is android/app/build/outputs/apk/release/app-release.apk
npm run score -- trial-data
```

The app does not run in Expo Go, because of the native alarm.
