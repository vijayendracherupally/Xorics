---
name: stats-page
description: "/stats is his private analytics page with its own one-time login; his standing rules: only him, dark, and CLOSING THE TAB MUST END THE SESSION"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: d8459083-bc98-4097-afe2-d7c0a0d0aee1
  modified: 2026-09-13T13:53:39.339Z
---

`xorics.com/stats` (built 13 Sep 2026) is the founder's private analytics page:
every count and chart (people, active, came back, 30-day series, funnel,
cohorts, busiest hour/day, rooms, doubts, write-ups, safety). Counts only, never
anybody's words. Visitors who never sign up are on Vercel Web Analytics instead.

His rules, all said 13 Sep, in order:
- "just for me, all type of analytics and visuals" - one private page.
- "forget about xorics account, I'll just create a one time username and
  password" - its own login in `web/supabase/admin.sql`, NOT a Xorics account.
  He sets the credentials himself in the Supabase SQL Editor; never type them.
- "also use dark mode there" - ink, not paper, even though paper is the rule
  for system speech elsewhere.
- "always remember: if I close the tab then that session is done, again I have
  to enter username and password".
- Then "but reload should work" - so: tab memory, stashed in sessionStorage
  only at `pagehide`, taken back only on a `reload` within 60s; reopened /
  duplicated tabs are refused and the token killed. No localStorage/cookie. DB
  expiry 12 hours. (A first version made reload ask again; he rejected that.)

**Why:** it is his private window on the business; he wants it locked by
default and treats convenience as the risk.
**How to apply:** never persist the /stats session or add "remember me";
`check-insights.ts` enforces the storage rule. Keep it bare, dark, counts only.
Status 13 Sep evening: deployed; admin.sql RUN by him (functions answer:
`insights` 42501 for a bad token, `stats_logout` 204); reload rule proven live
with a dummy token. Vercel Analytics probably not yet enabled (the /view
endpoint answered 401 in the console). See [[platform-name]], [[vijayendra-founder]].
