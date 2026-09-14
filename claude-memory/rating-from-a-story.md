---
name: rating-from-a-story
description: "14 Sep - how the hidden rating gets its start without asking anybody how good they are; his \"use AI like hell\" direction"
metadata: 
  node_type: memory
  type: project
  originSessionId: 93addcb5-228e-4cb2-ba6a-1b4c66351777
  modified: 2026-09-14T13:36:06.373Z
---

His rules, 14 Sep night, after he found the base rating had no real input:
- **Never ask directly** for strong/weak areas, a rating or problem counts -
  "that would just be an usual other platform". Ask *somewhere else*,
  indirectly. The cold start (first few rooms we don't really know them) is an
  accepted, normal risk.
- **Ground the intro in coding**, lightly, on that screen only - the old
  prompts were so plain people could talk about anything.
- His own idea, adopted: ask for **the last problem that really stumped them
  and what they did**. Built as `Story` / `cleanStory` / `withStory` in
  `lib/filing.ts`: area + difficulty + did (cracked / hinted / looked / stuck)
  -> strong or weak area in the existing `seed_skills` (no SQL change);
  check-engine pins that it lands within 100 of one engine game.
- **"Use AI like hell... we gotta make it intelligent system no matter what"**
  - at the initial stage, impressing users beats cost. Same spirit as
  [[adapt-to-the-user]]. The story, the intro and every doubt's filing all
  need the model key, which is still his to add to Vercel.

**How to apply:** new ways to learn about a person come from what they tell us
naturally (stories, doubts, rooms), read by the model - never a form or a
self-rating. See [[matching-hidden-rating]], [[matching-is-not-tags]],
[[say-what-is-switched-off]].
