# Hazir: Hostel Management App

**A hostel app for students, wardens and admins in India.** It shows who is in the hostel, who is on leave and who still needs a check at curfew. Today it is a demo with sample data, not yet for real use.

[Website](https://galahad-arpit03.github.io/Hazir/) · [Try it in the browser](https://galahad-arpit03.github.io/Hazir/app/) · [Download for Android](https://github.com/galahad-arpit03/Hazir/releases/latest)

| Folder | What is in it |
|---|---|
| [app/](app/README.md) | The Hazir app for Android, iPhone and web |
| [trial/](trial/README.md) | A separate Android app that tests whether phones notice entering and leaving |
| `website/` | The public site and the web demo |
| `brand/` | Logo files |

> This document is the product plan: what the app is, how every part behaves, and the order to build it in. The app is being built in [app/](app/README.md), screens first with sample data, reusing parts of [StayWise](../StayWise/README.md).

## Contents

1. [What we are making](#1-what-we-are-making)
2. [Why we are making it](#2-why-we-are-making-it)
3. [How it relates to the PG app](#3-how-it-relates-to-the-pg-app)
4. [Principles](#4-principles)
5. [Roles and permissions](#5-roles-and-permissions)
6. [Automatic in and out tracking](#6-automatic-in-and-out-tracking)
7. [Leave, night-out and curfew](#7-leave-night-out-and-curfew)
8. [Students, rooms and beds](#8-students-rooms-and-beds)
9. [Complaints](#9-complaints)
10. [Mess menu](#10-mess-menu)
11. [Voting](#11-voting)
12. [Meetings and notices](#12-meetings-and-notices)
13. [Notifications](#13-notifications)
14. [Screens](#14-screens)
15. [Technology](#15-technology)
16. [Data model](#16-data-model)
17. [Privacy, security and law](#17-privacy-security-and-law)
18. [Build plan](#18-build-plan)
19. [Risks](#19-risks)
20. [Later ideas](#20-later-ideas)
21. [Decisions](#21-decisions)

---

## 1. What we are making

Hazir ("present" in Hindi) is a mobile app and website for running a hostel: college, school, coaching, working professionals' or any other type. It is sold to many institutions, and each institution's data is completely separate. Inside an institution there are three roles:

- **Admin** sets up the hostels, appoints wardens and sees everything.
- **Warden** runs one or more hostel buildings day to day.
- **Student** lives in a bed and uses the app for leave, complaints, mess, votes and meetings.

The special feature is **automatic presence**. When a student's phone enters or leaves the hostel or the campus, the app updates their status to In hostel, In campus or Out for the warden and admin. The student does nothing and cannot change it.

### A normal day in the app

| Time | What happens |
|---|---|
| 7:30 am | Students see today's breakfast. Those who skipped dinner last night were already left out of the cook's count |
| 9:10 am | Asha leaves for class. Her status becomes In campus without her touching the phone. When she goes to the market later, it becomes Out |
| 11:00 am | Rohan reports a broken fan with a photo. The warden assigns it to the electrician |
| 4:00 pm | The warden opens a vote: "Sunday special: biryani or chole bhature?" |
| 6:00 pm | Asha asks for a weekend leave. The warden approves it |
| 9:30 pm | Curfew. The warden sees 108 In hostel, 4 In campus, 3 Out, 6 On leave and 4 Unconfirmed, and checks only the 11 who are not in the hostel or on leave |

## 2. Why we are making it

| Problem today | What the app does |
|---|---|
| Night attendance means knocking on every door | Shows who is in, so the warden checks only the exceptions |
| The gate register is illegible and often skipped | Records entry and exit automatically, with a searchable history |
| Nobody is sure which beds are free | Shows every bed's status live |
| Complaints are made verbally and forgotten | Gives each complaint an owner, a status and a deadline |
| Students are afraid to report a warden or ragging | Sends private reports straight to the admin |
| Leave is approved on paper or WhatsApp | One request, one approval, one record |
| The mess cooks for people who are away | Counts meals from leave and skipped meals |
| Decisions are made by whoever is loudest | Gives each student one vote |

## 3. How it relates to the PG app

[StayWise](../StayWise/README.md) is our PG management app. Its screens run on sample data and its backend has been started. The older [Bedzee plan](../PG's/README.md) covers the same product in more detail. Hazir overlaps with both: login, invitations, rooms, beds, complaints and notices.

**Recommendation: two separate apps built on one shared base.** They need different apps because the customers and the main purpose differ:

| | StayWise (PG) | Hazir (hostel) |
|---|---|---|
| Customer | Private owner | Institution or hostel trust |
| Main concern | Rent and vacant beds | Student safety, discipline and daily life |
| Roles | Owner, Manager, Tenant (Warden later) | Admin, Warden, Student |
| Money | Monthly rent, deposits, handovers | Usually a term or yearly fee, often paid to the college |
| Presence tracking | Not needed | Central feature |
| Typical size | 20–100 beds | 100–2,000 beds |

**Hazir is completed first.** It starts from what StayWise already has:

| From StayWise | Use in Hazir |
|---|---|
| Design components, theme and app shell | Move into a shared package |
| Bed map, complaints and notices screens | Adapt for wardens and students |
| Database tables for people, assignments, invitations, rooms and beds | Follow the same design, with institution and hostel in place of owner account and PG |
| Login code in the backend | Review, finish and share |

Presence, leave, curfew, mess, voting and meetings are new.

## 4. Principles

1. **The status must be honest.** If the app does not know where a student is, it says "Unconfirmed". It never guesses "In hostel".
2. **Zones, never a live map.** The app records only whether a student is in the hostel, in the campus or out. It does not track where they go.
3. **No punishment from GPS alone.** Automatic status tells a warden whom to check. A person confirms before any action is taken.
4. **The server decides access.** Each person receives only the data their role allows.
5. **Automatic, not student-controlled.** Students never mark themselves in or out. Only the system or a warden sets the status. If a phone is off or banned, the warden marks the student.
6. **Rules are settings.** Curfew, leave types, meal cut-offs and boundaries differ for each hostel.
7. **Records are closed, not erased.** Corrections keep the old value and the reason, until the retention period ends.

## 5. Roles and permissions

```
Admin                  runs the institution's hostels
  └── Warden           runs one or more hostel buildings
        └── Student    lives in a bed
```

A role is stored on an **assignment** (person + role + hostel), not on the person. One warden can run two buildings, and an admin can also act as a warden, with one login.

| Action | Admin | Warden | Student |
|---|---|---|---|
| Create hostels, rooms and beds | Yes | If allowed | No |
| Set the geofence and curfew | Yes | View | View |
| Appoint and remove wardens | Yes | No | No |
| Add students and allot beds | Yes | Yes | No |
| See who is inside or outside | All hostels | Own hostels | Own status only |
| Correct a presence status | Yes, with reason | Yes, with reason | No |
| Approve leave | Yes | Yes | Request |
| Handle complaints | All | Own hostels, except private ones | Raise and track own |
| Edit the mess menu | Yes | Yes | View, rate, skip meals |
| Create votes | Yes | Yes | Vote; suggest a topic |
| Call meetings | Yes | Yes | Attend, RSVP |
| Post notices | Yes | Yes | Read |
| View reports and export | Yes | Own hostels | Own data |
| View audit log | Yes | No | No |

**Joining:** the admin imports students from Excel or the warden adds them. Each gets a personal, single-use invitation that expires. There is no shared registration code, because codes leak.

### Many institutions

A fourth, internal role, **Platform Admin**, belongs to the company that runs Hazir. Institutions never see this role.

```
Institution signs up → verifies email → Platform Admin approves → first Admin sets up hostels
```

- The Platform Admin approves, rejects (with a reason) or suspends institutions, and sees counts, not student details.
- Every record carries its institution ID, and the server checks it on every request.
- Suspending an institution never deletes its data, and its admin can still export it.
- **Pricing is not decided.** Version 1 has no in-app billing; the first institutions can be invoiced by hand.

---

## 6. Automatic in and out tracking

This is the most valuable feature and the hardest to make reliable, so its limits are designed for, not hidden.

### 6.1 How it works

1. The admin opens a map and taps the corners of the **campus**, then of each **hostel** (usually 4–5 points each, up to 20). The app joins them into shapes.
2. The student installs the app, reads why location is needed, and allows it "all the time". This is done once.
3. The **phone** watches both boundaries. Its location is not streamed to the server.
4. On crossing, the phone sends one short message with the new zone and the time.
5. The server checks it and updates the warden's and admin's screens.

After the one-time setup, everything is automatic. There is no "I am in" or "I am out" button.

#### Two zones

```
┌───────────────── campus + 50 m ─────────────────┐
│                                                 │
│     ┌── hostel + 50 m ──┐                       │
│     │     In hostel     │       In campus       │      Out
│     └───────────────────┘                       │
└─────────────────────────────────────────────────┘
```

| Phone is | Status |
|---|---|
| Inside the student's hostel shape, or up to 50 m outside it | **In hostel** |
| Not there, but inside the campus shape or up to 50 m outside it | **In campus** |
| Beyond both | **Out** |

- The margin is added only outside each boundary, never inside. Each zone has its own margin setting. It absorbs location error, so a student near a wall is not marked away by mistake.
- The hostel is checked first, so a hostel at the edge of the campus works correctly.
- Each student is checked only against **their own** hostel. Visiting another hostel shows as In campus.
- "In hostel" means *in the hostel or close by*, not *in the room*.
- **The campus zone is optional.** A hostel with no campus uses only In hostel and Out.
- **The two zones are not equally reliable.** Campus or Out is the stronger result. In hostel or In campus is weaker, because a hostel is small and indoor location can be off by 20–50 m. Classrooms or a canteen within about 100 m of the hostel may not be told apart from it.

#### How a shape works when phones only support circles

Android and iPhone can watch only circles in the background. So the app uses two steps:

1. **Circles wake the app.** The server covers each shape with a few overlapping circles of about 100 m or more. The phone watches these at almost no battery cost.
2. **The shape decides.** When the phone crosses any circle, the app takes one fresh location and checks it against both shapes plus their margins. Only this result changes the status.

- The check runs on the phone. Only the zone name is sent, never the coordinates.
- **When in doubt, the student is not marked Out.** Out needs two readings, a few minutes apart, that are both beyond the 50 m margin even after allowing for the phone's reported location error.
- **When the hostel is uncertain but the campus is clear,** a student last seen In hostel stays In hostel until two readings show they have left it.
- If the location is less accurate than 50 m, the app tries again instead of guessing. If it still cannot tell, the previous status stays until the silent-phone rule (6.5) applies.
- A student can be outside a shape but still inside its circle, so no crossing happens. This is more common for the hostel, because its shape is smaller than the circle. A background check about every 15 minutes, when the phone allows it, and the curfew check catch this.
- A campus with separate blocks can have more than one shape.
- The admin can test the shape by walking the boundary with the app before turning it on.

### 6.2 What geofencing can and cannot do

| Limit | Effect | How we handle it |
|---|---|---|
| Location has an error, and we allow a 50 m margin | A tea stall 40 m outside the campus wall counts as In campus, and the lawn beside the hostel as In hostel | Accepted: each status includes "nearby" |
| In the background, alerts take about 2–3 minutes, and up to 6 when the phone has been still | Status is slightly late | Show "updated 4 min ago"; add a curfew grace period |
| Some phone makers stop closed apps. On a standard Android emulator, a closed app was still woken for every crossing we tried | Crossings may be missed on some brands | Detect silent phones; measure each brand in the location trial (Phase 5) |
| Android drops geofences after a restart | Crossings are missed | Register them again at start-up |
| With Wi-Fi scanning off, alerts may never arrive | Crossings are missed | Setup check warns the student |
| Location off, app removed, flat battery or no internet. No app can prevent this | No signal | Status becomes Unconfirmed; saved crossings sync later |
| A phone can be left in the room | Wrong "In hostel" | Night roll call and random checks |
| Location can be faked | Wrong zone | Flag mock locations to the warden |
| Phones watch only circles of about 100 m or more | Irregular campuses fit badly | Circles wake the app; the shapes decide (6.1) |

**A geofence says where the phone is, at the campus level. It cannot prove that a student is in their room.**

### 6.3 Signals used

| Signal | Strength | When used |
|---|---|---|
| **Geofence** | Automatic, approximate | Always on; the main method |
| **Roll call** | A person saw them | Warden checks at night, normally only the exceptions |
| **Gate scan** (optional, off by default) | Exact time | For strict hostels: the student scans a QR code at the gate that changes every 30 seconds |

**Standard setup: geofence + night check by the warden.** Nothing is needed from students. The gate scan is an extra an admin can turn on, and it needs a screen or tablet at the gate.

### 6.4 The five statuses

| Status | Meaning |
|---|---|
| **In hostel** | In their own hostel, or within 50 m of it |
| **In campus** | Away from the hostel, but in the campus or within 50 m of it |
| **Out** | Beyond the campus and its 50 m margin |
| **On leave** | Approved leave is running and the student is out |
| **Unconfirmed** | No reliable signal: phone off, permission removed, or signals disagree |

The warden always sees **how** the app knows: "In campus, by geofence, 6:42 pm" or "In hostel, seen by warden, 9:50 pm".

### 6.5 Rules for changing status

1. Students cannot set or edit a status.
2. A person's confirmation beats a gate scan, and a gate scan beats the geofence, until a **newer crossing** happens.
3. Leaving either zone counts only after a second reading, 5 minutes later by default, confirms it (6.1). This stops flickering at the boundary.
4. If the gate scan is on at the campus gate: after a scan-out, the phone may still be within the 50 m margin. The geofence cannot turn the status back until it has seen the student leave and return.
5. If the warden has marked a student present at night and the phone then reports leaving the hostel before morning, the status changes and the warden is alerted to check. In the daytime, an exit simply changes the status.
6. Before curfew, the server asks every phone for its current zone. Phones that do not reply become Unconfirmed.
7. A phone that has not reported for 12 hours (a setting) becomes Unconfirmed, the student is asked to fix it, and the warden sees the reason if the phone reported one, such as "location turned off".
8. A student has one registered phone. Changing it needs the warden's approval, which stops one person carrying a friend's login.
9. Manual corrections need a reason and are logged.

### 6.6 What the warden sees

- Five large counts: In hostel, In campus, Out, On leave, Unconfirmed. Tapping one opens the list.
- Filters by floor, room and time, with one-tap call.
- A curfew list containing only those who need checking.
- Entry and exit history for one student.
- The admin sees the same counts for every hostel side by side, and for the whole campus.
- An **emergency headcount** with names and rooms, downloadable for use offline. It is an aid only: in a fire, staff must still do a physical count.

### 6.7 What the student sees

- Their own status and history, **view only**. If it is wrong, they tell the warden, who can correct it with a reason.
- A setup check: location permission, battery setting, Wi-Fi scanning and last report.
- A clear statement of what is recorded, who can see it and when it is deleted.

**Students who cannot or will not share location** show as Unconfirmed, and the warden checks them in the night roll call. They are not blocked from the rest of the app.

---

## 7. Leave, night-out and curfew

Presence means little without leave. Otherwise every weekend trip looks like a missing student.

```
Requested → Approved or Rejected → Out → Returned
                                      └→ Overdue
```

- **Types:** late return, night out, home visit, medical, vacation. The admin can add more.
- A request has dates, destination, reason and contact number.
- The warden approves; long leave can also need the admin. For students under 18, a guardian's confirmation is recorded.
- Approved leave updates the student's status, curfew list and meal count together.
- The return is detected by geofence or gate scan. A late return marks the leave Overdue and alerts the warden.

**Random checks:** a phone left in the room shows a wrong "In hostel". On nights the admin chooses, the app picks a few random students shown as In hostel (5 by default) and adds them to the warden's roll call. The warden sees each one in person and marks Seen or Not found. Not found changes the status to Unconfirmed and follows steps 3 and 4 below.

**At curfew:**

The admin chooses the **curfew zone**: students must be in the hostel (default) or anywhere in the campus.

1. A student who is outside the curfew zone without leave gets a reminder first.
2. After the grace period (15 minutes by default), they appear on the warden's list.
3. The warden calls, confirms and records the result: returned, late with reason, or not reachable.
4. "Not reachable" alerts the admin. The warden, not the app, contacts the guardian.

Curfew can differ by day and hostel, or be switched off completely for adult hostels.

## 8. Students, rooms and beds

### Setup

Admin creates hostel → floors → rooms → beds. Rooms can be added in bulk: "Floor 1, rooms 101–120, 3 beds each".

| Bed status | Meaning |
|---|---|
| **Vacant** | Ready to allot |
| **Reserved** | Held for a student who has not arrived |
| **Occupied** | A student lives here |
| **Blocked** | Under repair |

The database itself prevents two students in one bed, even if two wardens press Save together.

### Student record

Name, photo, phone, course and year, roll number, guardian contact, emergency contact, blood group and allergies (optional), documents, bed history and leave history.

### Allotment

- **By the warden:** pick a student, pick a bed.
- **In bulk:** fill beds by course, year or a list at the start of the year. The warden reviews before saving.
- **Room change:** the student requests, the warden approves. Two students can request a swap, and both must accept.
- **Check-in and check-out:** keys, items issued and room condition with photos, so damage is not argued about later.
- **Year end:** vacate or promote a whole batch in one step.

### Fees

Version 1 records only a fee **status** for each term (Paid, Part-paid, Due) with a receipt number. Online collection comes later, reusing the PG app's money design. Colleges usually have their own fee system, so this should not delay launch.

## 9. Complaints

```
New → Seen → In progress → Fixed → Closed
                              └→ Reopened
```

- **Categories:** electrical, plumbing, cleaning, mess, internet, furniture, security, roommate, other.
- The student adds a description and photos. The room is filled in automatically.
- The warden assigns it to a staff member and gives an expected date.
- Each category has a time limit. A late complaint goes to the admin automatically.
- "Me too" on common-area problems avoids 40 copies of "the water cooler is broken".
- Only the student who raised it can confirm that it is fixed, or it closes by itself after 3 days.

### Private reports

Ragging, harassment, safety or complaints **about a warden** skip the warden and go directly to the admin. The student can hide their name; the report then has no name attached and gets a code for checking replies. The screen also shows the official anti-ragging helpline and emergency numbers, because the app must never be the only way to get help.

## 10. Mess menu

- Weekly menu with meal times, veg and non-veg marks, and allergens.
- The warden can change one day's meal, and students are notified.
- A student can skip a meal before a cut-off time. Approved leave skips meals automatically.
- The kitchen sees one number for each meal: **residents − on leave − skipped**.
- Students rate meals with one tap. The warden sees the best and worst dishes of the month.
- The menu can be decided by a vote.

The geofence is **not** used to reduce the meal count. A student who is outside at 6 pm may well be back for dinner.

## 11. Voting

For anything the hostel wants to decide: special dinner, festival plans, TV timings, mess committee or floor representative.

| Setting | Choices |
|---|---|
| Who votes | Whole hostel, a floor, a year, or mess members |
| Type | One choice, several choices, or yes/no |
| Privacy | Open (names visible) or secret |
| Results | Live, or only after closing |
| Minimum turnout | Optional, for example 50% |
| Effect | Advisory or binding, stated before voting |

Rules:

- One student, one vote, enforced by the database.
- The question and options cannot change after the first vote.
- The voter list is fixed when voting opens.
- In a **secret** vote, the app stores *that* a student voted separately from *what* was chosen, with no link between them. The vote therefore cannot be changed later. Results are hidden if fewer than 5 people vote, so choices cannot be guessed.
- Students can suggest a topic. If enough others support it, the warden is asked to open the vote.

This suits hostel matters. It is not designed for formal or legally binding elections.

## 12. Meetings and notices

### Meetings

1. The warden or admin sets title, agenda, time, place and audience.
2. Students get an invitation and reply Coming, Not coming (with reason) or Maybe.
3. At the meeting, a changing QR code marks attendance.
4. Afterwards, the organiser posts the minutes and action points, each with a person and due date.
5. A vote can be attached to an agenda item.

Admin–warden meetings use the same screen with a different audience.

### Notices

Posted to all hostels, one hostel, a floor or a year. Important notices can be pinned and need an "I have read this" tap, and the sender sees who has not. Emergency notices ignore mute settings.

## 13. Notifications

| Event | Who is told |
|---|---|
| Curfew reminder | The student |
| Curfew exceptions ready | Warden |
| Leave requested / decided | Warden / student |
| Leave overdue | Student, then warden |
| Complaint raised, updated or late | Warden / student / admin |
| Private report | Admin only |
| Menu changed, vote opened, meeting called | The audience chosen |
| Location stopped working | The student first; warden only as "Unconfirmed" |

**Ordinary entry and exit never sends a notification.** With 200 students it would mean hundreds of alerts a day, and the warden would ignore all of them. The status simply changes on screen.

Push and in-app messages are free. SMS and automatic WhatsApp are paid per message, so they come later.

## 14. Screens

| Group | Count | Screens |
|---|---|---|
| **Common** | 6 | Login; accept invitation; recover account; hostel switcher; notifications; profile and settings |
| **Student** | 14 | Home; my status and history; location setup; gate scan (optional); request leave; my leaves; new complaint; my complaints; private report; mess menu; votes; meetings; notices; my room |
| **Warden** | 14 | Today; presence board; curfew and roll call; student list; student profile; bed map; allot or change bed; leave approvals; complaints; edit menu and meal count; create vote; create meeting; post notice; check-in and check-out |
| **Admin** | 10 | Overview; hostels; rooms and beds setup; geofence and curfew setup; wardens; import students; private reports; reports; settings; audit log |
| **Gate** | 1 | Changing QR display (optional) |
| **Platform** | 3 | Institution sign-up; institutions list and approval; institution details |
| **Total** | **48** | Admin also uses the warden's screens. Random checks are part of the curfew and roll call screen |

Design rules: one main action for each screen, large text, colour never the only signal, English and Hindi from the start.

Look: a hostel at night. Dark teal for headers and the sidebar, and lamp yellow for a lit window, which means someone is in. The logo is an H: two hostel walls joined by a person, with a doorway below. Logo files are in `brand/`, app colours in `app/src/theme/index.ts`, website colours at the top of `website/css/styles.css`.

**Students need the mobile app,** because a website cannot watch a boundary in the background. Admins and wardens can use either.

## 15. Technology

The same choices as StayWise, so the shared parts really can be shared.

| Part | Choice |
|---|---|
| Mobile and web app | React Native with Expo (TypeScript) |
| Geofencing | `expo-location` first; a small native Android module if the location trial shows missed events |
| Backend | NestJS, one application with clear modules |
| Database | PostgreSQL on Supabase (Mumbai region), with Drizzle |
| Live warden screen | Server-sent events, with refresh as fallback |
| Scheduled work | pg-boss |
| Files | Supabase private storage |
| Push | Firebase Cloud Messaging |
| Hosting | Docker on a server in India |

Geofencing needs a custom development build; plan on not using the Expo Go test app.

```
Phone (OS watches the boundary)
   │  new zone + time + event ID
   ▼
Backend: check device → ignore duplicates → apply rules (6.5)
   ├── presence_events   full history, only added to
   ├── presence_current  one row per student, for fast screens
   └── live update  ──►  warden and admin
```

```
apps/
  mobile/      Student, warden and admin app (Android, iPhone, web)
  api/         Backend
packages/
  core/        Login, invitations, roles, audit (shared with StayWise)
  presence/    Status rules, pure functions, heavily tested
  ui/          Shared components
```

To share `core` and `ui`, both products should live in one repository. The simplest way is to add Hazir to the existing StayWise repository.

## 16. Data model

| Group | Tables |
|---|---|
| People and access | `institutions`, `users`, `assignments`, `invitations`, `devices`, `guardians` |
| Property | `hostels`, `rooms`, `beds`, `hostel_settings` |
| Students | `student_profiles`, `allotments`, `room_change_requests`, `documents`, `checklists` |
| Presence | `geofences`, `presence_events`, `presence_current`, `gate_scans`, `roll_calls` (nightly or random), `roll_call_entries`, `location_consents` |
| Leave | `leave_types`, `leave_requests`, `curfew_rules`, `curfew_exceptions` |
| Complaints | `complaints`, `complaint_updates`, `private_reports` |
| Mess | `menus`, `menu_items`, `meal_skips`, `meal_ratings` |
| Voting | `polls`, `poll_options`, `poll_voters` (who voted), `poll_ballots` (what was chosen) |
| Community | `meetings`, `meeting_attendance`, `meeting_actions`, `notices`, `notice_reads` |
| System | `notifications`, `audit_log` |

**The database enforces:** one active student for each bed, one active bed for each student, one vote for each student in a poll, no presence event counted twice, and no access to another institution's records.

`presence_events` stores student, hostel, old zone, new zone, phone time, server time, source and whether the location was mocked. It **does not store the student's latitude and longitude.** `geofences` stores each zone's type (hostel or campus), corner points, the margin and the generated circles.

## 17. Privacy, security and law

Location data about young people is sensitive. These points need a lawyer's confirmation before launch; this section is not legal advice.

| Topic | What it means for us |
|---|---|
| **Consent** | Explain location use in plain words before asking. Record the consent and allow withdrawal |
| **Students under 18 (DPDP Act)** | Parental consent is normally needed, and tracking children is restricted. The 2025 Rules exempt educational institutions for educational activities or the safety of enrolled children. **It is unclear whether a private hostel that is not part of an institution qualifies.** The main duties are expected from around May 2027 |
| **How we handle under-18s** | We assume some students are under 18. Their location tracking stays off until a guardian's consent is recorded; until then they show as Unconfirmed and are checked by roll call. How a guardian's identity is verified needs the lawyer's advice |
| **Tracking beyond the hostel** | Commentary suggests the exemption may not cover tracking off campus. Recording only the boundary crossing keeps us on the safer side |
| **Google Play** | Background location needs a declaration form, a demonstration video and a clear in-app explanation, and Google can refuse it. Apply early |
| **Retention** | Entry and exit history deleted after 90 days by default; ID documents 90 days after leaving |
| **Parents of adult students** | No access by default. Sharing needs the student's agreement |

Security basics: Argon2id passwords, two-step login for admins, encrypted traffic and backups, short-lived links for documents, every view of a student's presence history logged, and only masked Aadhaar accepted.

---

## 18. Build plan

Estimates assume two developers and one part-time designer. They are planning figures, not promises.

**All screens are built first with sample data. The database and backend come after.** Until Phase 6 the data stays on one device, so Part A is for demos and feedback, not real use.

### Part A: no database, no backend

**Status:** Phases 1, 2, 3 and 4 are built, so every screen in Part A exists. Phase 5 is in progress: the trial app is built in [trial/](trial/README.md) and works on an emulator, but no real phone has been tested yet.

| Phase | Weeks | What is built | Finished when |
|---|---|---|---|
| **1. App base** | 2 | Project setup, design, menus, English and Hindi, sample data, sample accounts for every role, the 6 common screens | The app opens on Android and web as any role |
| **2. Student app** | 3 | The 14 student screens | A student can do every task with sample data |
| **3. Warden app** | 3 | The 14 warden screens | A leave request made as a student can be approved as a warden on the same device |
| **4. Admin app** | 3 | The 10 admin, 3 platform and 1 gate screens | All 48 screens work, ready to demo |
| **5. Location trial** | 3 | Real boundary detection for the hostel and campus shapes, testing margins of 30, 50 and 75 m, with the log kept on the phone and exported as a file. Run on 15–20 real phones (Xiaomi, Vivo, Oppo, Realme, Samsung, iPhone) at one real hostel, compared with paper registers at the hostel door and the campus gate | We know the real catch rate and delay. Target: 90% of crossings caught, half of them within 10 minutes (this includes the 5-minute double check). Hostel and campus zones are scored separately |

### Part B: database and backend

| Phase | Weeks | What is built | Finished when |
|---|---|---|---|
| **6. Backend base** | 4 | Database, real login, invitations, roles, institution sign-up and approval, hostels, rooms, beds, students, Excel import, allotment, audit log | A warden can set up a real hostel without help, and tests prove that no institution or hostel can see another's data |
| **7. Presence and leave** | 4 | Consent (including guardians), live status, leave, curfew, roll call, random checks, push notifications | Seven nights where the app's list matches a physical count, with Unconfirmed cases shown honestly |
| **8. Everything else** | 2 | Complaints, private reports, mess, votes, meetings, notices, reports | Every screen uses real data |
| **9. Pilot and launch** | 5 | Hindi review by a native speaker, optional gate scan, security check, fixes, store approval | One hostel uses it for a full month |

**Total: 29 weeks, about 7 months.**

**The location trial does not have to wait for Phase 5.** It needs no backend, so it can run beside Phases 1–4 as soon as a hostel is found, and it must finish before Phase 7. If phones miss too many crossings, we fix it with a native module first, and turn on the gate scan only if that fails.

If something must be cut for an earlier launch, cut voting and meetings. Presence, leave, beds and complaints are what a hostel will choose the app for.

### Must be true before launch

- One institution cannot reach another's data through any route, proven by tests.
- A warden cannot open another hostel's data through any route, proven by tests.
- A warden cannot see private reports.
- The presence rules pass tests for flickering, late, duplicate, out-of-order and missing events.
- Two wardens allotting one bed at once gives one success and one clear error.
- Location uses no more than about 3% of the battery a day on test phones.
- A backup has actually been restored.

### Website

`website/` is the public site, live at https://galahad-arpit03.github.io/Hazir/. It is plain HTML, CSS and JavaScript.

- Preview: `python3 -m http.server 8000 -d website`, then open http://localhost:8000
- Contact form: uses [Web3Forms](https://web3forms.com). The access key is `WEB3FORMS_KEY` at the top of `website/js/main.js`
- Demo: `node scripts/build-web.mjs` builds the app into `website/app/`. Run it after changing the app and commit the result
- Publish: `git subtree push --prefix website origin gh-pages`. GitHub Pages serves that branch

### Android release

1. Raise both `version` and `android.versionCode` in `app/app.json`.
2. Write what changed in `.github/release-notes/v<version>.md`.
3. Commit, push, then `git tag v<version>` and `git push origin v<version>`.
4. When the release is out, change the version in the two download links in `website/index.html` and publish the website.

GitHub then runs the tests, builds the APK and publishes it with that text. The APK uses Expo's shared test signing key. That is fine for a demo, but the Play Store and any real use need our own key.

## 19. Risks

| Risk | Answer |
|---|---|
| Phone makers close background apps | Location trial (Phase 5), setup check for each brand, Unconfirmed status |
| Students feel spied on and refuse | Zone only, no map, open history, an alternative method |
| Wardens trust the app too much | Roll call stays; the source of each status is always shown |
| Google refuses background location | Apply during Phase 7; gate scan works without it |
| Students leave phones in rooms | Random checks and roll call; never claim the app proves presence |
| Too many features at once | Phases, each with a clear finish line |

## 20. Later ideas

In-app subscriptions and billing for institutions; online fees; guardian view with consent; visitor register; biometric or RFID gate; laundry slots; asset inventory; gym and common-room booking; lost and found; SOS button; roommate matching by habits; Wi-Fi or Bluetooth beacons for building-level presence; SMS alerts.

## 21. Decisions

### Decided or assumed in this plan

| Decision | Reason |
|---|---|
| Screens first, database and backend after | Chosen by the owner; screens are cheap to change before the backend exists |
| The name is Hazir | Chosen by the owner; trademark check still to do |
| Sold to many institutions | Chosen by the owner; Platform Admin and sign-up are in version 1, billing is not |
| Built before StayWise is finished | Chosen by the owner |
| Some students are under 18 | Assumed, because schools and coaching hostels are customers |
| Separate app from StayWise, with a shared base | Different customers and purpose, but many parts match |
| Three roles for customers, plus an internal Platform Admin | Simple to understand; staff are names on a complaint, not logins |
| Boundary crossings only, no live location | Enough for safety, with less legal and trust risk |
| Status is automatic, using two zones (hostel and campus), each with a 50 m outer margin | Shows hostel, campus or out; students cannot alter it |
| Warden night check stays; gate scan is optional | Covers missed signals and phones left in rooms |
| Fees are status-only in version 1 | Colleges usually have a fee system |

### For you to decide

1. **Which hostel can be used for the location trial (Phase 5)?** It can run as soon as one is found
2. **What will institutions pay:** per student, per hostel or a yearly fee?
3. **Is the name Hazir legally free?** An attendance app called Hazir HR Hub already exists, so check the trademark registry before spending on branding.

---

### Sources for section 6 and section 17

- [Android: create and monitor geofences](https://developer.android.com/develop/sensors-and-location/location/geofencing)
- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/)
- [Google Play: background location permission](https://support.google.com/googleplay/android-developer/answer/9799150?hl=en)
- [DPDP Rules, Fourth Schedule](https://www.dpdpa.com/schedule/schedule4.html)
- [DSCI: FAQs on children's personal data](https://www.dsci.in/files/content/documents/2025/FAQs-on-Children-and-PwD-personal-data.pdf)
