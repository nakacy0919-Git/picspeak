# Phase 9A/B — public lesson cache audit and Pages-only content versions

Baseline: 091fe7939f1218f98ad97ea93c120b0596a4be73. Source review, not measured browser traffic.
- Public lesson JSON: five-minute catalog and thirty-minute detail TTL; bounded IndexedDB (96 entries, 512 KiB per entry), four in-flight requests, deduplication and overload cooldown already exist.
- Ordinary practice: scoring and history on device; Web Speech API may use browser-provider services, not our own speech backend.
- Classroom: one Supabase RPC on result completion, sessionStorage retry; no change in this PR. Verify all six modes on an approved test origin. Classroom always bypasses persistent cached lessons as before; version-pinning the actual assignment is a separate Classroom contract change.
- Story menu loads all listed stories; home-world downloads six HD chunks; teacher catalog has a direct fetch. Profile these before changing UI or loading behavior.
- External runtime dependencies include Tailwind CDN, fonts, flags, analytics, ads, and optional Google Forms. Do not treat them as Vercel traffic or remove them without functional testing.

## Change
Pages build embeds SHA-256 of each allowlisted public JSON into the existing loader, and changes its HTML script query to the hash of the generated loader. No new request, new JSON files, server function or external service. Unchanged public content can be reused for up to seven days (same bounded storage); a new build's changed fingerprint bypasses old cache. On a mismatch or failed digest, use the valid network response but do not cache it under the hash. Missing Web Crypto or a non-Pages build retains the prior TTL behavior. Classroom retains network freshness and the original request flow. No scoring, speech, bridge, Vercel or DNS config change. Expired content still fails closed on network error; this is not an offline feature.

## Gates before production
- node --test tests/public-lesson-cache.test.cjs tests/public-media.test.cjs
- node scripts/build-pages.mjs && node --test tests/pages-static.test.mjs
- node --test tests/picspeak-regression.test.mjs tests/oralquest-speech.test.mjs tests/snapshot-asr-match.test.mjs
- DevTools cold/warm/reload request counts and bytes for all six modes; repeated same unchanged cache-resident lesson across pages should make zero additional lesson JSON requests. Compare against prior release, not all page traffic.
- Verify Safari iPad and Chrome PC microphone, scoring, updates, storage denial, and Classroom score delivery with a test account. Record peak and warm traffic before projecting 100k daily users. Never load-test production without authorization.

No production traffic or actual recognition accuracy measured. Pages preview, not main, until tests and real-device smoke checks pass.

## Existing regression blocker found by new PR CI
Public media/cache tests passed 21/21. The legacy history privacy text assertion was updated to verify the actual, more explicit current notice. The expanded regression subsequently failed at `theme_l2_128/elementary`: all target sets populated, expected 100, actual 75. No scoring code or lesson content changed in this phase. Investigate whether the older test still matches the current rubric; do not weaken the score gate. The build and static checks run before the regression to obtain independent build evidence. Keep PR in draft until the discrepancy is resolved and all gates pass.
