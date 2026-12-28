# Ideas from what others do (looked at 2026-12-28)

Four ideas, in a suggested order. Each lands by itself. The sources' own pages were read, their apps not tried. Check first that an idea is not in the app already: a fifth one was.

1. **Share your quiz result** (small). After a round, a button copies or shares a short score line and a link. The first round of the day is the same for everyone, so results compare. `src/main.ts` has
   sharing with a copy as the fallback; `src/quiz-control.ts` has no button. The text must not give the answers away. Seen: the "Share result" button of [Date the Globe](https://datetheglobe.jenniferjiangkells.com/).
2. **Who has ruled this spot?** (medium). A long press (right click on a computer) on any point gives a timeline of every state that held it; a tap jumps the map there. A link can carry the spot. The card's
   timeline (`src/history.ts`) follows a state, not a place. It needs a lookup made ahead, or every border file loaded: measure before choosing. Where the answer is a people's rough area it says so.
   Seen in the READMEs of [Time Atlas](https://github.com/zohad1/time-atlas) and [Who Ruled Earth](https://github.com/erikfetzer/worldhistory-map-web); no code of theirs is needed.
3. **Save a stretch of history as a video** (medium). Pick two dates and a region; get an upright or wide clip with the date on it, from Play and `src/sweep.ts`. Years from CShapes (1886 on) are under
   non-commercial, share-alike terms: check what the clip's credit has to say. Not checked: recording on an iPhone, and in the Windows and Android apps. Seen: the export listed by [Pastlas](https://pastlas.com/).
4. **Roman roads** (medium). A layer in Roman dates, or in the Fall of Rome tour alone. Data: [Itiner-e](https://zenodo.org/records/17122148), CC BY 4.0, 78 MB as GeoJSON, so it needs heavy simplifying.
   About 90% of the length is conjectured and one segment in five has a date or builder: draw it as roughly where roads ran, not as growing over time.
