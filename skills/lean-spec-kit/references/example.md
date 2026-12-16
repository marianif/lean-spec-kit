# Worked example — one slice from open to verified

A small notes app ("Pocket Notes"). The repo already has truth docs and two
verified specs. This example shows the third slice, **reminders**, from index row
to frozen history.

## Before (in `specs/README.md`)

```markdown
| Spec | Status | Milestone | Covers |
|---|---|---|---|
| [0001-notes-crud.md](0001-notes-crud.md) | verified | M0 | `01-flow.md` F1; `02-model.md` Note; `05-build.md` M0 |
| [0002-folders.md](0002-folders.md) | verified | M1 | `01-flow.md` F2; `02-model.md` Folder |
| 0003-reminders | pending | M2 | `01-flow.md` F3; `02-model.md` Reminder; `03-surfaces.md` reminder sheet |
| 0004-export | pending | M3 | `01-flow.md` F6; `04-api.md` export |

## Coverage map (truth → specs)

| Truth | Covered by |
|---|---|
| `01-flow.md` F1 | 0001 |
| `01-flow.md` F2 | 0002 |
| `01-flow.md` F3 | 0003 (pending) |
| `02-model.md` Note, Folder | 0001, 0002 |
| `02-model.md` Reminder | 0003 (pending) |
| `03-surfaces.md` reminder sheet | 0003 (pending) |
```

## Opening

The first pending row becomes a file when work starts. Draft first:

```markdown
# 0003 — Reminders

Status: draft
Milestone: M2
Covers: `docs/01-flow.md` F3; `docs/02-model.md` (Reminder); `docs/03-surfaces.md` (reminder sheet); `docs/05-build.md` M2
Next step: approve the slice, then implement T1–T4

## Goal

Let a user set a one-shot reminder on a note so time-sensitive notes come back
without searching. Serves principle "the note finds the person".

## Scope

- `reminder_at` on a note, stored in local storage, validated as a future time.
- Reminder sheet from the note menu: date + time, clear reminder.
- On launch and every minute while open: notes due produce one in-app banner.

## Out of scope

- Repeating reminders (kept for a later row in `docs/08-later.md`).
- Push notifications and background delivery.

## Contract delta

- `Note.reminder_at: string | null` (ISO-8601 UTC) in `02-model.md`.
- Reminder sheet copy in `03-surfaces.md`.
- F3 due state in `01-flow.md`.

## Approach

- Schema + migration in `src/model/note.ts`.
- Scheduler hook `src/reminders/useDue.ts` with 60 s tick and launch check.
- Sheet component `src/ui/ReminderSheet.tsx`; banner in `src/ui/App.tsx`.

## Tasks

- [ ] T1 schema, validation and migration
- [ ] T2 reminder sheet UI and copy
- [ ] T3 due scheduler and banner
- [ ] T4 tests for validation, due state and sheet

## Verification

- `npm test` — validation, due boundary, one-banner-per-note.
- Manual: set a reminder one minute ahead, keep app open, see one banner;
  clear the reminder, relaunch, no banner.

## Findings

- (while doing) Reminder must store UTC; local time is display-only.
- (while doing) A missing `reminder_at` column must not break existing notes —
  migration defaults to null.
```

## While doing

Tasks get checked off as they land; `Findings` grows by appending lines. If the
user asks for recurring reminders mid-slice, it goes to the pending row or a new
pending row — not into this spec.

```markdown
Status: doing
Next step: fold findings into `02-model.md` and `03-surfaces.md`, update index, close

- [x] T1 schema, validation and migration
- [x] T2 reminder sheet UI and copy
- [x] T3 due scheduler and banner
- [ ] T4 tests for validation, due state and sheet

## Findings

- (while doing) Reminder must store UTC; local time is display-only.
- (while doing) A missing `reminder_at` column must not break existing notes —
  migration defaults to null.
- (while doing) Due check runs at launch too, not only on the tick; document
  both triggers in `01-flow.md` F3.
```

## Fold-back commit

The closing commit lands code + updated truth + closed spec + index together:

- `docs/02-model.md`: `Note.reminder_at` field, UTC rule, null default.
- `docs/01-flow.md`: F3 due state, launch check and 60 s tick.
- `docs/03-surfaces.md`: reminder sheet and banner copy.
- `specs/0003-reminders.md`: `Status: verified`, `Next step: complete`,
  tasks all checked, findings preserved.
- `specs/README.md`: index row links the file with status `verified`, coverage
  map rows updated from `0003 (pending)` to `0003`.

## After (in `specs/README.md`)

```markdown
| [0003-reminders.md](0003-reminders.md) | verified | M2 | `01-flow.md` F3; `02-model.md` Reminder; `03-surfaces.md` reminder sheet; `05-build.md` M2 |
| 0004-export | pending | M3 | `01-flow.md` F6; `04-api.md` export |
```

The verified spec is never edited again. Six months later someone reads
`docs/02-model.md` for the reminder shape and `specs/0003-reminders.md` only to
understand how that slice was built and what it learned.
