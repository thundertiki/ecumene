# Ecumene

Pick a date and see the world's political borders on a 3D globe, from 300,000 BC to today. Press play to watch
empires rise and fall, see battles, treaties and city foundings near the date, and follow early humans out of Africa. Tap a country for its
name at that time, its status and capital (from 1886), and a Wikipedia summary.

- Before 1886: the states of the chosen year ([Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria),
  from 3400 BC), and where there are none, peoples and cultures in fainter colours from the nearest earlier of about 40
  world maps ([historical-basemaps](https://github.com/aourednik/historical-basemaps)), or from an older one where that is empty.
- 1886 to 2019: borders change on the exact day ([CShapes 2.0](https://icr.ethz.ch/data/cshapes/)).
- From 2020: present-day borders ([Natural Earth](https://www.naturalearthdata.com/)).
- Spreads: how farming went over the world, from about 2,000 dated places and the lists they come from, and cropland to today.
- A quiz: who ruled here in 1200? Five questions a round, a new round for everyone each day.
- Guided tours: the fall of Rome, the Mongol Empire, the colonial empires, World War I and the breakup of the USSR, stop by stop on the map.

Enjoying it? [Support on Ko-fi](https://ko-fi.com/J2Y62A9SV0): voluntary, nothing is locked behind it.

## Use it

**[Open Ecumene in your browser →](https://thundertiki.github.io/ecumene/)**

On a phone, choose *Add to Home screen* (Android Chrome: ⋮ menu → *Install app*; iPhone Safari: Share →
*Add to Home Screen*) for a full-screen app. Once it has loaded, the borders of every date keep working offline, and an update downloads only the data that changed.

## Installers

Windows and Android installers of version 0.7.1 are on the
[releases page](https://github.com/thundertiki/ecumene/releases/tag/v0.7.1). They are not updated for now: the web
app above installs on both.

## Run it
```
npm install
npm run dev
```

On Linux (Node 24), to build and test without downloading Electron:
`ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci`, `npm test`, `npm run build`. The Windows installer is built on Windows; the
Android app builds on either.

Tests: `npm test`. Rebuild the data: `npm run data:fetch`, then `npm run data:build`,
`npm run data:states` and `npm run data:entities` (every step: `docs/pipeline.md`).

## Licences
Code: GPL-3.0-or-later. Data: see [public/data/LICENSES.md](public/data/LICENSES.md). The 1886–2019 border data is
CC BY-NC-SA 4.0, so the app is free and non-commercial.
