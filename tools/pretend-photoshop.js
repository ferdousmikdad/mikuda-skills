// Runs the real script with a pretend Photoshop and real files, for Mikuda's
// own test: node tools/pretend-photoshop.js <mikuda.psjs>

const fs = require("node:fs");
const path = require("node:path");
const { pretend } = require("../tests/pretend.js");

const { ps } = pretend({ fonts: ["Arial-Black", "Arial-BoldMT", "ArialMT"] });
const file = (place) => ({
  name: path.basename(place),
  read: async () => fs.readFileSync(place, "utf8"),
  write: async (text) => fs.writeFileSync(place, text),
  delete: async () => fs.unlinkSync(place),
});
const folder = (place) => ({
  getEntry: async (name) => { fs.statSync(path.join(place, name)); return file(path.join(place, name)); },
  createFile: async (name, { overwrite }) => { fs.writeFileSync(path.join(place, name), "", { flag: overwrite ? "w" : "wx" }); return file(path.join(place, name)); },
});
const localFileSystem = {
  getEntryWithUrl: async (url) => { const place = url.replace(/^file:/, ""); fs.statSync(place); return folder(place); },
  createSessionToken: (entry) => entry.name,
};
const uxp = { storage: { localFileSystem }, host: { version: "pretend" } };
const AsyncFunction = (async () => {}).constructor;
const run = new AsyncFunction("require", fs.readFileSync(process.argv[2], "utf8"));
setTimeout(() => process.exit(2), 60000).unref();
run((name) => ({ photoshop: ps, uxp })[name]).catch((error) => { console.error(error); process.exit(1); });
