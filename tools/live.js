// Makes one Photoshop script from the plugin's own files, which runs the
// same test as the panel's Test button. For a real try without Adobe's
// developer tool: node tools/live.js, then open the file in Photoshop.
//
// With a plan file as well (node tools/live.js out plan.json) it makes that
// design instead, with the drawn stand-ins for photos that are not in out/.

const fs = require("node:fs");
const path = require("node:path");

const plugin = path.join(__dirname, "../photoshop-expert/plugin");
const out = path.resolve(process.argv[2] || path.join(__dirname, "../out"));
fs.mkdirSync(out, { recursive: true });

const design = process.argv[3] && JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const standIns = JSON.parse(fs.readFileSync(path.join(plugin, "../examples/stand-ins.json"), "utf8"))
  .filter((steps) => !fs.existsSync(path.join(out, steps[steps.length - 1].file)));
const all = design && [...standIns, design];

const names = ["check.js", "words.js", "light.js", "commands.js", "tools.js", "plan.js", "selftest.js"];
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
  remove: async () => {},
};
let result;
try {
  const plans = new (load("./plan.js").Plans)(ps, files);
  const designs = ${JSON.stringify(all || null)};
  result = designs ? await load("./selftest.js").tryDesigns(plans, designs, 1) : await load("./selftest.js").selfTest(plans, 1);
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
