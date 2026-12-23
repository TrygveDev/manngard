# Manngard

![A foggy forest at night, with a strip of tape round a tree](public/og.jpg)

A multiplayer horror game that runs in the browser. A search party looks for Iver Holm, 8, on the third night. Find him, then carry him home. You only hear each other if you are close. Something else is listening.

Up to 6 players. Wear headphones.

## Play it on your own computer

```
npm install
npm run dev
```

Open http://localhost:5199, press **Start a search party**, go through the radio check (it sets up the microphone), and send the invite link or the four-letter code to the others from the sign-in sheet. The link only works for other people once the game is hosted (below), because browsers only allow the microphone on `https` or `localhost`.

The published game is at https://manngard.trygve.dev

## Host it for free

```
npm run build
```

Everything ends up in `dist/`. It is plain files, and it runs on Cloudflare Pages now (project `manngard`, production branch `main`). Any free static host works. No file may be over 25 MB there. Files in `public/assets` get a stamp of their content in a build, so players never mix an old sound file with a new version of the game. There is no server to run or pay for: players find each other through public relays and then talk directly, browser to browser.

A few strict office and school networks block direct connections. Those players will not be able to join.

## Controls

W A S D walk, Shift run, C crouch (tap or hold), F light, E pick up or help, Q whistle, hold Tab for what to do, M mute yourself, Esc pause.

Lost? Shout his name or press Q, then stand still and listen.

The volume is on the front page and in the pause menu. The pause menu also has the music, and one slider for each player's voice.

When a night is over, **Search again** takes the same party into a new forest.

## How it works (spoilers)

- The host's browser runs the director (`src/sim.js`). If the host leaves, another player takes over.
- The thing in the forest has a position, makes sound and moves branches. It is never drawn. There is no model of it.
- It hunts by ear. Running, shouting and the whistle make noise, and the ring round the microphone dot closes in and turns red the more it has heard. Crouching and walking quietly is safest. Being in a group does not protect you.
- Iver's first drawing lies early along the tape. It shows what to do when something breaks far off and comes running. The game never says it in words.
- When it is near, your flashlight blinks. Turn round to look, and the light goes out for a moment.
- When bushes start moving in a circle around you: walk away, slowly.
- Things happen along the path, there and back (`src/beat.js` decides when). Animals (`src/beasts.js`), things that lie or hang there, some of which move when nobody looks (`src/scenes.js`), and things to get past (`src/trials.js`). Real jump scares are limited to three a night, at least three minutes apart. Which ones you meet depends on the forest.
- Heavy fog throws the party far apart. Find each other before it finds one of you.
- In the fog a light may call you with a friend's voice. If it goes out when you get close, run (`src/lure.js`).
- After the fourth find, somebody on the radio asks you to come back to the car. It is not Base. Getting in loses the game.
- Finding Iver is halfway. Someone carries him on their shoulders, the fog comes back, the light at the road goes out, and the generator has to be started again (`src/home.js`, `src/way.js`).
- It is not the same every night. Each night it cares most about one thing, and the end card says which (`HABITS` in `src/sim.js`). Everything worth adjusting is in `TUNE` in the same file.
- It replays things players have said. Those clips stay in memory on each player's own computer and are gone when the night is over. Anyone can turn that off for their own voice, next to the microphone settings.
- A player who is taken can be brought back: find their flashlight.

## Rebuilding the art

`tools/` has the whole pipeline: `fetch-assets.mjs` downloads the scans, `blender/*.py` builds trees, props and people, `optimize.mjs` compresses them, `audio.mjs` packs the sound, `far-audio.py` packs the far-off sounds, `places.py` builds the car, the bridge and the other places, and `score/` makes the music.

`tools/voice` makes the spoken lines with Fish Audio S2-Pro on your own graphics card (16 GB): `serve_fish.py` records takes, `score.py` checks them against the captions, `pick.py` chooses, `master.py` cuts, paces and puts them on the radio, `check.py` checks the result, and `audio.mjs` packs it. The chosen takes are in `tools/voice/takes`. See the README in that folder. Fish Audio's licence is for non-commercial use, and "Built with Fish Audio" must stay visible on the front page.

## Credits

See [CREDITS.md](CREDITS.md). The voice tools build on Fish Audio's code: see [NOTICE.txt](NOTICE.txt) and [their licence](licences/fish-audio-research-license.md). Built with Fish Audio.
