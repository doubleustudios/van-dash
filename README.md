# Van Dash

Pick a runner, then jump over prickly plants and puddles to reach the rainbow. A one-button game for children.

Made from the W Studios game starter with [Phaser 4.3](https://phaser.io), TypeScript and Vite.

## How to play

Pick one of eight runners with a click, a tap or the left and right arrow keys, then press **Play**. The runner runs by itself. Click, tap, or press Space, the up arrow or W to jump.

- Jump over plants and puddles, and jump up onto the purple blocks.
- A bump costs nothing: a bubble carries the runner back to the last flag, and the gems stay found.
- Everybody who keeps trying reaches the rainbow. The score is the gems found, and the best one is remembered.
- After a run, the maths bonus gives an extra gem for each right answer.

The level is in `src/logic/level.ts`, and the speed and jump are at the top of `src/logic/dash.ts`.

## Play it here

Needs Node 22 or newer.

```
npm install
npm run dev
```

## Put it online

Once: open **Settings > Pages** and choose **GitHub Actions** as the source, then open **Actions > Put the game online** and press **Run workflow**. After that it goes online by itself on every merge to `main`.

On an iPad, open the game's address in Safari, tap **Share**, then **Add to Home Screen**. After its first run it works with no network.

## Check it

| Command | What it does |
| --- | --- |
| `npm test` | Checks the rules, the shared parts and the theme |
| `npm run build` | Checks the types and builds the game into `dist` |
| `npm run e2e` | Plays the built game in real browsers. Run `npx playwright install chromium webkit` once first |
| `npm run icons` | Remakes the app icons from `public/icons/icon.svg` |
| `npm run sounds` | Remakes the sound effects from `scripts/make-sounds.mjs` |

While `npm run dev` is running, `/showcase.html` shows every button, panel and icon.

`CLAUDE.md` says where everything belongs.

## Credits

- [Phaser](https://github.com/phaserjs/phaser), MIT licence
- [Fredoka](https://github.com/hafontia/Fredoka-One) typeface, SIL Open Font License 1.1
- The eight runners come from [VanMon](https://github.com/fvangor4/vanmon). See `src/assets/runners/SOURCES.md`
- Sounds: see `src/assets/sounds/SOURCES.md`
