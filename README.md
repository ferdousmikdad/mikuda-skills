# Mikuda skills

Extra skills for [Mikuda](https://github.com/ferdousmikdad/Mikuda), for those who want them.

| Skill | What it does | State |
|---|---|---|
| `photoshop-expert` | Studies a banner and builds a new one like it in Photoshop | Being built: the plugin's 29 commands, the guide, 7 recipes and one example, and the script Mikuda opens in Photoshop |

The plan is in Mikuda's repo, in `docs/skills`.

## The Photoshop script

`photoshop-expert/script.js` is the one file Mikuda opens in Photoshop: nothing to install. `node tools/build.js` makes it, and `recipes/commands.md`, from `plugin/` and `script/`. Run it after every change there; a test checks it. It was tried in Photoshop 2027 on a Mac.

In Mikuda: Settings, Skills, **Get** on Photoshop Expert. It downloads `packs/photoshop-expert.json`, which `tools/build.js` makes too. Mikuda knows that file by its commit and SHA-256 (`src/skills/get.rs` there), so after a change here: build, commit, push, and put the new commit, size and sum in Mikuda.

To try a change before that: `mikuda skill add <this folder>/photoshop-expert`.

## The Photoshop plugin: a spare

Mikuda does not use it now. It shares the commands with the script.


`photoshop-expert/plugin`. Tried in Photoshop 2027 (28.0.1) on a Mac. It should load from 2025 (26.0) on, but older ones and Windows were not tried. It works only in documents it made or copied, never saves over a file, talks only to the Mikuda on this computer, and has no command that runs free code.

**Try it with a panel:** install Adobe's UXP Developer Tool from Creative Cloud, choose Add Plugin, pick `photoshop-expert/plugin/manifest.json`, then Load. In Photoshop open Plugins > Mikuda and press Test.

**Try it without a panel:** `node tools/live.js`, then open `out/live.psjs` in Photoshop and allow it. The answer is in `out/result.json`. On a Mac, `tools/try.sh` does all of it.

Both make a sample in a new document and close it without saving.

**Make the example design:** `tools/try.sh "Adobe Photoshop 2027" photoshop-expert/examples/hiring.json`. Put your own `person.jpg`, `camera.jpg` and `ring-light.jpg` in `out/` first, or it draws simple stand-ins.

| File | What is in it |
|---|---|
| `commands.js` | Every command and its allowed values |
| `check.js` | Refuses wrong values |
| `words.js` | Photoshop's own words for shapes, text and styles |
| `tools.js` | Small steps the commands share |
| `plan.js` | Runs many commands as one plan, with Stop |
| `selftest.js` | The test behind the Test button |
| `files.js` | Mikuda's own folder; no file there is ever replaced |
| `about.js` | Tells Mikuda the version and every command |
| `line.js` | The private line to Mikuda |

## Tests

`npm test` needs only Node. It uses a pretend Photoshop, and no real files.

MIT licence.
