---
name: hg-release
description: Release a new Ecumene version - bump the version, build the Windows installer and Android APK, tag, create the GitHub release and update the README Download table. Use when Ben asks to release, ship, publish or "make installers" for ecumene after a change.
---

# Release Ecumene

Run from `ecumene`.

**Web only for now** (Ben 2026-12-23: "we don't need the installers right now", to look at again before a store release):
steps 1, 2 and 5 (the push deploys the site). The installer parts (3, 4, 6) are kept for that day.

## Steps
1. **Check:** `npx tsc -p <repo>` and `npx vitest run --root <repo>` pass; `git status` shows only this change.
2. **Version:** bump `version` in `package.json` (patch for fixes, minor for features).
3. **Push the code first, without the README's new version** (its download links must not point at files that do not exist
   yet), then build. From `hub`: Android there; Windows over `ssh -n pc` in its clone of this repo (pull,
   `npm ci`, `npm run dist:win`), then `scp` the installer into `release/` here.
   **Build both** (into `release/`):
   - `npm run dist:win` → `release/Ecumene-Setup-<v>-x64.exe`
   - `npm run dist:android` → `release/Ecumene-<v>.apk` (paths in git-ignored
     `pipeline/android-build.local.json`)
4. **README:** replace the old version number in the Download table (`sed s/<old>/<new>/g README.md`).
5. **Commit and push**, then `git tag v<v>` and `git push origin v<v>`.
6. **GitHub release:** `gh release create v<v> --repo thundertiki/ecumene --title "Ecumene <v>"`
   with both installers, and notes in this shape: **New/Fixes** (Ben's words, user-facing), then **Downloads**
   with the SmartScreen ("More info → Run anyway") and Play Protect ("More details → Install anyway") tips.
7. **Report:** the release link, what changed, and what was not tested on a real phone.

## Notes
- The APK is debug-signed; it installs over earlier versions built on this PC.
- New data files need a `public/data/LICENSES.md` row and, if user-visible, an About panel line.
- The repo is public: no personal paths, emails or secrets in commits.
