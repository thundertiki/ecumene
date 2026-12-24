# Rename History Globe to Ecumene

Ben picked **Ecumene** (`/ˈɛk.jʊˌmiːn/`, "EK-yoo-meen") on 2026-12-23, keeping the existing globe icon for now and deferring any byline/tagline.

## Decisions to confirm with Ben before public/irreversible changes
1. **Domain:** Did he buy `ecumene.app`? If yes, configure GitHub Pages custom domain (add a `CNAME` file in `public/` plus DNS) and use `app.ecumene` as the app ID. If not yet, use `io.github.thundertiki.ecumene` (or wait for the domain before a store release, since Android/iOS app IDs are permanent once published).
2. **GitHub repo rename:** Ask Ben before renaming `thundertiki/history-globe` to `thundertiki/ecumene` (public URL change). Note: GitHub redirects old repo URLs and GitHub Pages URLs (`thundertiki.github.io/history-globe/`) only while no new repo takes the old name; if keeping a custom domain or renaming the repo, verify old share links (`#...` / `#tour=...`) still resolve cleanly.

## Files to update
- **Web app & PWA:** `index.html` (`<title>`, `<h1>`), `public/manifest.webmanifest` (`name`, `short_name`), `src/main.ts` (`SITE`, share/document titles), `src/about.ts` (heading/copy), `vite.config.ts` (`base` path if switching from `/history-globe/` to `/` on a custom domain or `/ecumene/`).
- **Package & Electron:** `package.json` (`name`, `productName`, `homepage`, `build.appId`, `build.productName`), `desktop/main.cjs` (`title`).
- **Android / Capacitor:** `capacitor.config.json` (`appId`, `appName`), `android/app/build.gradle` (`namespace`, `applicationId`), `android/app/src/main/res/values/strings.xml` (`app_name`, `title_activity_main`, `package_name`, `custom_url_scheme`), and Java/Kotlin package path under `android/app/src/main/java/` if `applicationId` changes.
- **Docs & metadata:** `README.md`, `AGENTS.md`, `docs/next.md` (cut the name block once done). If the repo folder/name changes, update `projects.md` and any references in `../agents` as well.

## Keeping old links working
- If moving to a custom domain (`https://ecumene.app/`), GitHub Pages automatically redirects `thundertiki.github.io/<repo>/...` to the custom domain (hash fragments `#...` and `#tour=...` are preserved by browsers on 301 redirects—verify in a real browser).
- If staying on GitHub Pages under a renamed repo (`thundertiki/ecumene`), verify `thundertiki.github.io/history-globe/` redirects cleanly and doesn't break relative asset paths or the service worker cache (`src/sw.js`).

## Verification
- `npm test` and `npm run build` pass.
- `node tests/e2e-check.mjs` passes with the new title and paths.
- Check `python -I ../agents/scripts/cfg-lint.py --docs` passes.
- If Android app ID changed, verify `npm run dist:android` builds cleanly.
