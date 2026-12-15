# PicSpeak Phase 8 — Cloudflare Pages free static hosting

This is an additive, provider-independent build. The existing Vercel project and DNS remain unchanged.

## Build

From the repository root using Node.js 22+ and Git:

```sh
node scripts/build-pages.mjs
node --test tests/pages-static.test.mjs
```

Output: `dist-pages/`. No runtime functions, paid integrations, API tokens, or R2 bucket are needed for the current public site. Only tracked web assets in the public allowlist are copied; the build fails if Pages Free's 20,000-file or 25 MiB per-file limit is exceeded. The generated _headers preserves cache policies. A real 404 prevents missing JSON from being served as HTML.

## Initial deployment (owner action)

Cloudflare Dashboard → Workers & Pages → Create application → Pages → Import existing Git repository. Connect only `nakacy0919-Git/picspeak`.

| Setting | Value |
|---|---|
| Framework preset | None |
| Production branch | main |
| Root directory | repository root |
| Build command | node scripts/build-pages.mjs |
| Build output directory | dist-pages |
| Node version | 22 |
| Functions | none |

Do not add paid Workers, R2, or image transformation integrations. Choose Git integration rather than Direct Upload if Git-connected releases are preferred. Keep the existing production domain attached to Vercel until the preview has passed checks. Cloudflare will issue the actual pages.dev URL; do not assume a hostname is available.

## Verify before changing DNS

- Open the assigned Pages URL, then index, play, story, picflash, teacher, and articles. Verify local data and images, missing-resource HTTP 404 and the cache headers.
- Verify microphone permission, recognition, audio output, scoring, and local progress in supported Safari/iPad and Chrome/PC browsers.
- Test all six Classroom modes with a test account and non-production assignment. Classroom currently permits the canonical PicSpeak origin in production; use only its existing development configuration for temporary test origins. Do not broaden trusted origin matching.
- Pages redirects /play.html to /play (and likewise for story and picflash). The bridge accepts both exact paths without changing origin, token, assignment, or opener checks. Confirm the browser preserves the URL fragment during the redirect.
- The preferred final cutover retains https://www.pic-speak-story.com/ so existing URLs, browser origin storage and Classroom's trusted production origin remain intact. Do not change domain ownership or DNS until the new site is ready and HTTPS is verified.
- Record the current DNS configuration for rollback. If needed, restore the previous records. Do not delete the Vercel project until cutover and real-device testing have passed.

## Cost boundary

Pages static asset requests are free and unlimited under the documented limits. This does not cover third-party speech/browser services, authenticated Supabase reads/writes, domain renewals, R2, or other apps. Monitor file count and build limits. Current public media can stay on Pages; reserve R2 for larger or independently updated collections only if justified.

Official references:
- https://developers.cloudflare.com/pages/functions/pricing/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/configuration/serving-pages/
