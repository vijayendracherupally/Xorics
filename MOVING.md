# Moving Xorics to a new computer

Everything online stays where it is: Supabase (the database), Vercel (the
site), Hostinger (xorics.com). Only three things live on the machine, and this
repository carries two of them.

| What | Where it comes from |
|---|---|
| The code, the design, `CLAUDE.md` | this repository |
| Claude's memory | `claude-memory/` in this repository |
| The keys (`web/.env.local`) | **not in here, on purpose** - carry it by USB or a password manager, or copy each value again from its own dashboard |

Never commit `web/.env.local`, `.vercel-config/`, or Claude's transcripts (the
`.jsonl` files beside the memory folder) - the transcripts contain real keys.

## Steps

1. Install Node 24, Git, and the Claude desktop app.
2. Clone this repository to `D:\1New_Attempt\Claude1`. The same path keeps
   Claude's memory folder name the same (step 6).
3. Put `.env.local` back into `web/`.
4. In `web/`, run `npm install`.
5. `npx vercel login`, then `npx vercel link` and pick the existing project
   `honest-room`. The `--global-config` flag in `CLAUDE.md` was a workaround
   for the old laptop; try without it first.
6. Open the project in Claude once, then copy everything in `claude-memory/`
   into `%USERPROFILE%\.claude\projects\<folder>\memory\`, where `<folder>` is
   the one Claude just created (`D--1New-Attempt-Claude1` for the path above).
7. Ask the first session to read `CLAUDE.md`, run the test suites, and check
   the old laptop's traps under "Environment traps" (read-only `D:`,
   `--global-config`, `/tmp`) - update or delete what no longer applies.

## Backing up

`backup.ps1` copies the memory in, commits and pushes:

    powershell -ExecutionPolicy Bypass -File D:\1New_Attempt\Claude1\backup.ps1
