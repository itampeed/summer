# Summer Tracker — Setup

A Next.js daily-habit tracker for students, backed by Firebase Auth + Firestore.

## 1. Firebase console — one-time setup

Open the Firebase console for project **summer-5d7bb**.

### Enable Email/Password auth
1. **Build → Authentication → Get started**
2. **Sign-in method** tab → enable **Email/Password** (skip the magic link option).

### Create Firestore database
1. **Build → Firestore Database → Create database**
2. Pick a location (use one close to your users, e.g. `asia-south1` for Pakistan).
3. Start in **production mode** (we ship our own rules).

### Deploy the security rules
The file `firestore.rules` in this repo contains the rules. You can paste them manually OR use the Firebase CLI.

**Manual:**
1. **Firestore → Rules** tab in the console.
2. Replace the contents with the contents of `firestore.rules`.
3. Click **Publish**.

**CLI (one-time):**
```bash
npm install -g firebase-tools
firebase login
firebase init firestore   # link to project summer-5d7bb, accept defaults
firebase deploy --only firestore:rules
```

## 2. Run the app

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## 3. First login (admin)

1. You'll land on the login page.
2. Enter your **email** (`mbilalsafdar77@gmail.com`) and password (`Bilal@2135`).
3. On first login, the app auto-creates your auth account + admin profile, then sends you to `/admin`.

You'll see four sections in the sidebar:
- **Overview** — at-a-glance cohort stats + a 14-day trend line.
- **Students** — add students by registration number, set an initial password they can use to sign in.
- **Tasks** — edit the global daily checklist (all students see the same list).
- **Analytics** — leaderboard, per-task completion, time-of-day histogram, category breakdown.

## 4. Adding students

In **Students → Add student**:
- Reg number (e.g. `2024-CS-101`) — becomes their login ID
- Full name
- Initial password (at least 6 chars) — give this to the student

Internally each student is created with email `{regnumber}@summer.local` so Firebase Auth has something to work with — students never see this; they just type their reg number.

## 5. How students use it

1. Sign in at `/login` with reg number + password.
2. See today's task list grouped by category.
3. Check the boxes they've completed → click **Save**.
4. **Saved checks lock with a timestamp** — they can't uncheck or backdate.
5. They can continue checking + saving throughout the day.
6. At local midnight, the page rolls over to a fresh day.
7. **History** page shows their last 7/14/30 days with a chart and per-day breakdown of which tasks they checked + when.

## 6. Anti-corruption guarantees

These are enforced by `firestore.rules` (not just the UI):
- A student can only write to their own day doc.
- An existing check entry **cannot be removed** by any client request.
- An existing check entry's **timestamp cannot be modified**.
- Only the admin can write to the global tasks config.
- Only the admin can create or list student profiles.

If a student bypasses the UI (e.g. browser devtools), they still cannot un-check a saved task — the server rejects the write.

## 7. Notes & limits

- **Deleting a student** in the admin UI removes their profile and historical day docs, but the underlying Firebase Auth account remains. To fully delete, go to **Firebase Console → Authentication → Users** and remove them.
- **Timezone**: midnight rollover uses the student's local browser time. Lock timestamps are stored as ms epoch (UTC) and rendered in local time.
- **Scale**: the analytics page reads all student day-docs for the selected range. Fine for a school (≤ 200 students); for thousands of students you'd want denormalized rollups.

## 8. Deployment

Any Next.js host works (Vercel is easiest):
```bash
npm run build
# then push to Vercel / your host of choice
```

No env vars needed — the Firebase config is public (it identifies the project; security is enforced by the rules).
