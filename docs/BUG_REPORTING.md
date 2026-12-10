# Bug reports and the Cloud Functions runbook

This page covers three things:

- how a player's report becomes a public GitHub issue, and what is stripped for privacy;
- how to triage and fix a report;
- the owner's runbooks for the Function secrets, the billing kill-switch (SAFE-01) and App
  Check.

The full list of Cloud Functions is in `docs/ARCHITECTURE.md` ("Cloud Functions").

## From report to issue

1. The player opens the reporter. There are three ways in, and all call `openReport()` in
   `src/features/report/open-report.ts`:
   - the command palette (⌘K, "Report a bug or idea");
   - the account menu ("Report a bug");
   - a crash screen ("Report this problem"), which pre-fills the form from the error
     (`crash-report.ts`).
2. `ReportDialog.tsx` asks for a type, a severity, the screen, a title and a description. It
   can attach a screenshot (`capture-screenshot.ts`) and a debug snapshot
   (`collect-debug-context.ts`).
3. The client writes `/bug_reports/{id}` with `status: "new"` (`report-io.ts`). The screenshot
   goes to Storage at `bug-reports/{uid}/{id}.png`.
4. `onBugReportCreated` (`functions/src/index.ts`) formats the issue, opens it on the
   repository named by the `GITHUB_REPO` secret, and writes `issueNumber`, `issueUrl` and
   `status: "opened"` back to the report. On failure it sets `status: "error"`.
5. The dialog shows "Opened as issue #N" once the write-back arrives.

The rules allow a signed-in, non-blocked user to create a report only for their own uid and
only with `status: "new"`. Only admins read, update or delete reports. A client can never set
`issueNumber` itself. See `firestore.rules` and `storage.rules`.

## What reaches the public issue

The tracker is public. `formatIssueBody` in `functions/src/issue-format.ts` decides what goes
in, and `issue-format.test.ts` pins it.

- **Public**: the title and description the player wrote; type, severity, screen and locale;
  the report id as a `Report ref`; and an allowlist of debug fields (`appVersion`, `gitSha`,
  `mode`, `userAgent`, `viewport`, `dpr`, `theme`, `locale`, `online`, `serviceWorker`,
  `capturedAt`). A new debug field stays private until someone adds it to that allowlist.
- **Private** (in Firestore only, shown in the `/admin` inbox): the reporter's uid, the
  character and campaign ids, the URL and path (they contain those ids), the recent console
  errors (they can quote user data), and the screenshot.

The `/admin` inbox shows the private part of each open report. On each visit it asks the public
GitHub API which issues are closed (`src/lib/github-issue-state.ts`). It then deletes those
reports, screenshot first and doc second (`src/lib/bug-report-reconcile.ts`). If GitHub cannot
be reached, nothing is deleted. Reports with no issue number are never deleted.

## Triage and fix

1. Read the issue, then the private details in `/admin` (the `Report ref` links the two).
2. Reproduce the bug. Follow the `diagnosing-bugs` skill.
3. Write a failing test at the place where the cause lives, not where the symptom shows
   (the `tdd` skill).
4. Fix the cause until the test passes.
5. Put `Fixes #N` in the commit message, so the merge closes the issue.

## Function secrets (owner, one-time)

Secrets live in Secret Manager. Set each one with `firebase functions:secrets:set <NAME>`:

| Secret         | Used for                                                                     |
| -------------- | ---------------------------------------------------------------------------- |
| `GITHUB_TOKEN` | a fine-grained token with Issues read/write on the tracker repository only   |
| `GITHUB_REPO`  | `owner/repo` of the tracker; unset means `DEFAULT_REPO` in `issue-format.ts` |
| `MAIL_HOST`    | SMTP host for the daily digest; unset means `smtp.gmail.com`                 |
| `MAIL_USER`    | SMTP user                                                                    |
| `MAIL_PASS`    | SMTP password (for Gmail, an App Password)                                   |
| `MAIL_FROM`    | the sending address                                                          |
| `OWNER_EMAIL`  | where the daily digest goes; no default, so no digest until it is set        |

If you move the tracker, change both `GITHUB_REPO` (where issues are filed) and the client's
`VITE_GITHUB_REPO` build variable (where the admin inbox reads closed issues).

To test locally, run `npm --prefix functions test` for the pure formatters. To run the trigger,
build with `npm --prefix functions run build`, start
`firebase emulators:start --only functions,firestore,storage,auth`, and create a
`bug_reports` doc in the Emulator UI. Without secrets the function sets `status: "error"`.

## SAFE-01

SAFE-01 is the billing kill-switch. A £15 Cloud Billing budget publishes to the Pub/Sub topic
`budget-kill`. `onBudgetAlert` reads each message. When actual cost passes the budget, it
detaches billing from the project. A forecast alert never trips it. The decision is a pure
function in `functions/src/budget-kill.ts`, tested in `budget-kill.test.ts`. The commands are in
`scripts/safe-01.sh`; the `just` recipes wrap it. Only the owner runs them, because they touch
billing and IAM.

| Command             | What it does                                                          |
| ------------------- | --------------------------------------------------------------------- |
| `just safe-arm`     | one-time, idempotent setup: APIs, topic, budget, detach grant, deploy |
| `just safe-arm-dry` | prints every command of `safe-arm` and changes nothing                |
| `just safe-status`  | read-only: ARMED, NOT ARMED or FIRED, piece by piece                  |
| `just safe-restore` | recovery after the switch fired                                       |

The runtime service account gets only `roles/billing.projectManager` on the project. That role
can detach billing but cannot re-link it. Only the owner can turn billing back on.

**What breaks when it fires.** All Cloud Functions stop, and so does Cloud Storage. Hosting and
Firestore may keep working on the free quota, so a loading page does not mean the app is
healthy. Treat the app as down until billing is back.

**Recovery.**

1. Block the abusive accounts first, from `/admin` or by setting `status: "blocked"` on their
   `/users/{uid}` doc.
2. Run `just safe-restore`. It removes the detach grant first, because month-to-date cost is
   still over budget and the switch would fire again. Then it re-links billing and re-enables
   the APIs.
3. Re-arm with `just safe-arm` once cost is under budget or the new month starts.
4. Redeploy any missing Function, then confirm with `just safe-status`.

If `just safe-status` says **BILLING ACCOUNT CLOSED** (for example after a free trial ended),
SAFE-01 did not fire. Reopen or upgrade the billing account in Cloud Billing first;
`safe-restore` cannot do that.

## App Check rollout runbook

The client starts App Check (reCAPTCHA Enterprise) only when `VITE_APPCHECK_SITE_KEY` is set
(`src/lib/firebase.ts`). Local dev and the emulators never start it. Set
`VITE_APPCHECK_DEBUG=true` to use a debug token in dev or e2e; allow-list that token in the
Firebase console.

Firestore and Storage run App Check in monitor mode. The one step left is to enforce it, and it
is owner-gated. First check the App Check metrics in the Firebase console: nearly all requests
must be verified. Enforcing earlier blocks every live player whose client sends no token.
