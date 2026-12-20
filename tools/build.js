// Makes the one file Mikuda opens in Photoshop, and the list of commands the
// brain reads, and the pack that Mikuda gets: node tools/build.js. Run it after every change in plugin/ or
// script/; a test checks that it was done.

const fs = require("node:fs");
const path = require("node:path");

const skill = path.join(__dirname, "../photoshop-expert");
const parts = ["check", "words", "light", "commands", "tools", "plan", "selftest", "about"].map((name) => `plugin/${name}.js`).concat("script/session.js");

// A file that is needed but not packed would only be noticed in Photoshop.
for (const name of parts) {
  for (const [, needed] of fs.readFileSync(path.join(skill, name), "utf8").matchAll(/require\("\.[^"]*\/([\w-]+\.js)"\)/g)) {
    if (!parts.some((each) => path.basename(each) === needed)) throw new Error(`${name} needs ${needed}, which is not packed`);
  }
}

const script = () => `// Made by tools/build.js from plugin/ and script/. Do not change it here.
// Mikuda writes one line before this: what this piece of work needs.
const real = require;
const all = {
${parts.map((name) => `${JSON.stringify(path.basename(name))}: (module, require) => {\n${fs.readFileSync(path.join(skill, name), "utf8")}}`).join(",\n")}
};
const loaded = {};
const load = (name) => {
  const own = name.split("/").pop();
  if (!name.startsWith(".")) return real(name);
  if (!loaded[own]) { loaded[own] = { exports: {} }; all[own](loaded[own], load); }
  return loaded[own].exports;
};
const ps = real("photoshop");
const { storage, host } = real("uxp");
const disk = storage.localFileSystem;
const open = (place) => disk.getEntryWithUrl(\`file:\${place}\`);
const entry = async (folder, name) => { try { return await folder.getEntry(name); } catch { return null; } };
let work = null;
try {
  work = { run: await open(MIKUDA.run), files: await open(MIKUDA.files) };
} catch {
  // The work is over, and its folder is gone.
}
if (work) {
  const { run, files } = work;
  const folder = {
    read: async (name) => { const it = await entry(run, name); try { return it && await it.read(); } catch { return null; } },
    write: async (name, text) => (await run.createFile(name, { overwrite: true })).write(text),
  };
  const own = {
    token: async (name) => {
      const it = await entry(files, name);
      if (!it) throw new Error(\`there is no file \${name} in Mikuda's folder\`);
      return disk.createSessionToken(it);
    },
    // A taken name gets a number: no file is ever replaced.
    create: async (name) => {
      const dot = name.lastIndexOf(".");
      let free = name;
      for (let number = 2; await entry(files, free); number += 1) free = \`\${name.slice(0, dot)}-\${number}\${name.slice(dot)}\`;
      return files.createFile(free, { overwrite: false });
    },
    remove: async (name) => { const it = /^mikuda-test-/.test(name) && await entry(files, name); if (it) await it.delete(); },
  };
  const { Session } = load("./session.js");
  await new Session({ ps, files: own, folder, start: MIKUDA, photoshop: (host && host.version) || "" }).go();
}
`;

const commands = () => `${require(path.join(skill, "plugin/about.js")).commandsInWords()}\n`;

// The skill in one file, for the Get button: only what Mikuda keeps. Mikuda
// knows this file by its SHA-256, so a new one needs a new Mikuda.
const pack = () => {
  const recipes = fs.readdirSync(path.join(skill, "recipes")).filter((name) => name.endsWith(".md")).sort();
  const files = {};
  for (const name of ["skill.json", "guide.md", "sources.md", ...recipes.map((name) => `recipes/${name}`), "script.js"]) {
    files[name] = fs.readFileSync(path.join(skill, name), "utf8").replace(/\r/g, "");
  }
  return `${JSON.stringify({ pack: 1, files }, null, 1)}\n`;
};
// In this order: the pack holds the two before it.
const made = { "script.js": script, "recipes/commands.md": commands, "../packs/photoshop-expert.json": pack };

if (require.main === module) {
  fs.mkdirSync(path.join(skill, "../packs"), { recursive: true });
  for (const [name, make] of Object.entries(made)) fs.writeFileSync(path.join(skill, name), make());
}
module.exports = { made, skill };
