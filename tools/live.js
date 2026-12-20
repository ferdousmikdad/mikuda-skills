// Makes one Photoshop script from the plugin's own files, which runs the
// same test as the panel's Test button. For a real try without Adobe's
// developer tool: node tools/live.js, then open the file in Photoshop.

const fs = require("node:fs");
const path = require("node:path");

const plugin = path.join(__dirname, "../photoshop-expert/plugin");
const out = path.resolve(process.argv[2] || path.join(__dirname, "../out"));
fs.mkdirSync(out, { recursive: true });

const names = ["check.js", "words.js", "commands.js", "tools.js", "plan.js", "selftest.js"];
const modules = names
  .map((name) => `${JSON.stringify(`./${name}`)}: (module, require) => {\n${fs.readFileSync(path.join(plugin, name), "utf8")}\n}`)
  .join(",\n");

const script = `const real = require;
const all = {${modules}};
const loaded = {};
const load = (name) => {
  if (!all[name]) return real(name);
  if (!loaded[name]) { const module = { exports: {} }; loaded[name] = module; all[name](module, load); }
  return loaded[name].exports;
};
const ps = real("photoshop");
const { storage } = real("uxp");
const system = storage.localFileSystem;
const folder = await system.getEntryWithUrl(${JSON.stringify(`file:${out}`)});
const files = {
  token: async (name) => system.createSessionToken(await folder.getEntry(name)),
  create: (name) => folder.createFile(name, { overwrite: true }),
};
let result;
try {
  result = await load("./selftest.js").selfTest(new (load("./plan.js").Plans)(ps, files), 1);
} catch (error) {
  result = { good: false, why: String((error && error.stack) || error) };
}
const { picture, ...rest } = result;
const put = async (name, data) => (await folder.createFile(name, { overwrite: true })).write(data);
if (picture) await put("picture.txt", picture);
await put("result.json", JSON.stringify(rest, (key, value) => (key === "jpeg" ? "(picture)" : value), 1));
`;
fs.writeFileSync(path.join(out, "live.psjs"), script);
console.log(path.join(out, "live.psjs"));
