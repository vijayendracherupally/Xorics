---
name: github-backup
description: 14 Sep 2026 - the project is a git repo pushed to his PRIVATE GitHub repo vijayendracherupally/Xorics; backup.ps1 copies memory into claude-memory/ and pushes; keys and transcripts never go
metadata: 
  node_type: memory
  type: reference
  originSessionId: 93addcb5-228e-4cb2-ba6a-1b4c66351777
  modified: 2026-09-14T05:43:54.644Z
---

**Repo:** https://github.com/vijayendracherupally/Xorics (private - checked
14 Sep: a signed-out visitor gets 404). Branch `main`, root
`D:\1New_Attempt\Claude1`. First push 14 Sep; his GitHub sign-in was already
cached in Git Credential Manager, so pushes from the shell just work.

His words: "push everything including memory". Done, EXCEPT three things kept
out on purpose and told to him: `web/.env.local` (the keys), `.vercel-config/`
(Vercel login token), and Claude's `.jsonl` transcripts - scanned 14 Sep, they
contain the real Deepgram, Groq and Vercel keys. Code and memory hold none.

**How to apply:** `claude-memory/` in the repo is a COPY of this memory folder.
After changing memory or code at the end of a session, run
`powershell -ExecutionPolicy Bypass -File D:\1New_Attempt\Claude1\backup.ps1`
(mirror memory, commit, push) - or the copy goes stale. Moving machines:
`MOVING.md` in the repo. Never `git add` anything outside `.gitignore`'s
protection; re-scan for key values before a push if a new kind of file appears.
Windows PowerShell 5.1's `Invoke-WebRequest` fails on GitHub (TLS) - that is
not "no internet"; git itself reaches GitHub fine. See [[honest-room-build-state]].
