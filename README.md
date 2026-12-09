# Shanzia

Explore a pixel-art Kingston, build a reggae arrangement, perform and take it to the dub studio. The interface is in Hebrew. An iPhone in portrait orientation is a good place to start.

[Play Shanzia](https://undergie.github.io/shanzia-live/) · [Opening film](https://undergie.github.io/shanzia-live/#intro) · [Touch conductor experiment](https://undergie.github.io/shanzia-live/#conductor) · [Discover music](https://undergie.github.io/shanzia-live/#discover) · [Main stage](https://undergie.github.io/shanzia-live/#stage) · [Studio](https://undergie.github.io/shanzia-live/#studio) · [CROSSTUNE](https://undergie.github.io/shanzia-live/#crosstune)

[Design decisions and mobile usability checks (Hebrew)](docs/creator-experience.md)

## Run locally

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory public` and open [the local game](http://127.0.0.1:8000/). Use HTTPS on other devices. A tap starts audio. The production game runs from static files.

## Project layout

- `public/modules/intro/` contains the original opening film, its portrait cut and still posters. Players can skip straight to music or the map.
- `public/modules/discovery/` contains twelve original grooves, three weekly selections, individual photo credits and local bookmarks. The excerpt and editable track use the same musical data.
- `public/modules/mix/` contains the share-link format, the listening room and explicit system share/copy actions. A recipient can edit a copy on their own device.
- `public/modules/world/` contains the map, six residents, quests, fishing, travel and the licensed photo gallery.
- `public/modules/conductor/` is a standalone live performance experiment. A beat-clocked ensemble interprets one- and two-finger gestures in a circular pad. It also provides keyboard and single-control equivalents.
- `public/modules/music/` contains the live audio transport, stage, studio and jukebox. [Music controls and tests](MUSIC.md).
- `public/modules/puzzles/` contains the board generator, Hebrew crossword and arrow grids, song boards and original listening cues.
- `public/modules/culture/` contains the Kingston cinema. The YouTube player loads after the viewer selects a film.
- `public/modules/social/` contains trivia, the daily challenge and the public score reader.
- `public/data/` contains the quiz bank and record notes. `public/assets/` contains interface art and game record sleeves.
- `checks/` contains maintainer checks. Run `npm run check` with Node 22 or newer. The optional browser audio test uses Playwright and can be run with `node checks/music.cjs` when Playwright and Chromium are available.

## Player data and public scores

Player nicknames, songs, progress and rewards are saved on the current browser. The first nickname keeps the guest save. At the end of a daily round a player can open a prefilled issue, sign in on GitHub and explicitly publish the five answer positions under their GitHub name. The honor-system leaderboard reads public issues, recalculates each score and uses the first valid submission per account and UTC day. Named compositions and drafts are local to the player. Sharing an arrangement places the title and instrument settings in the URL fragment. The share link omits microphone recordings, player identity and progress. Clearing browser data clears local progress. GitHub's API limits can temporarily affect the public results.

With Playwright and Chromium installed, run `node checks/phone-journey.cjs http://127.0.0.1:8000/` against a local server to exercise first visit, editing, studio handoff, personal library, discovery bookmarks and an independent recipient opening and remixing a shared song. The check uses isolated browser profiles.

Run `node checks/conductor-touch.cjs http://127.0.0.1:8000/` against that server for the conductor. It sends one- and two-finger input, monitors audio output, and checks that stopping and leaving the room release the audio context. For a sample-level comparison of the gestures, run `SHANZIA_CONDUCTOR_AUDIO=1 node --test checks/conductor-score.test.mjs`.

## Music, images and cultural sources

The opening film has an original score and pixel animation created from Shanzia game art. The stage and listening exercises synthesize original music in the browser. The song crossword links to individual Apple Music tracks. [Puzzle editorial sources](public/modules/puzzles/sources.html). Each photograph carries its creator, licence and original file page in the gallery and in [gallery.json](public/modules/world/gallery.json). Project pixel art and album illustrations are separate from those photographs. The cinema embeds official UNESCO films. [Reggae music of Jamaica](https://www.unesco.org/archives/multimedia/document-4760) · [Maroon heritage of Moore Town](https://ich.unesco.org/en/lists?RL=00053) · [Kingston Creative](https://kingstoncreative.org/sounds-of-the-city-tour/)

## Release

Run the checks and commit on `main`. The Pages source is the root of the `gh-pages` branch, which contains the exact contents of `public/`. Update it with `git subtree push --prefix=public origin gh-pages`. Check the published site after GitHub Pages finishes building.
