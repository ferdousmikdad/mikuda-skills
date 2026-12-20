const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const folder = path.join(__dirname, "../photoshop-expert/plugin");
const { COMMANDS } = require(path.join(folder, "commands.js"));
const { Plans } = require(path.join(folder, "plan.js"));
const { selfTest } = require(path.join(folder, "selftest.js"));
const words = require(path.join(folder, "words.js"));
const { pretend } = require("./pretend.js");

const start = (options) => {
  const world = pretend(options);
  return { ...world, plans: new Plans(world.ps, world.files) };
};
const fresh = { do: "document.new", as: "ground", width: 1000, height: 1000 };
const box = (as, more = {}) => ({ do: "shape.box", as, x: 100, y: 100, w: 200, h: 100, fill: "#112233", ...more });

test("the test page tries every command and closes only its own documents", async () => {
  const { ps, plans, Doc, log } = start();
  const users = new Doc("holiday.psd", 800, 600);
  const result = await selfTest(plans, 1);
  assert.equal(result.why, undefined);
  assert.deepEqual(result.untried, []);
  assert.ok(result.good && result.picture);
  assert.deepEqual(ps.app.documents.map((each) => each.name), ["holiday.psd"]);
  assert.equal(ps.app.activeDocument, users);
  assert.ok(log.saved.every((each) => each.asCopy));
  assert.deepEqual(log.removed.sort(), log.saved.map((each) => each.name).sort());
});

test("a wrong value refuses the whole plan before anything runs", async () => {
  const wrong = [
    [{ do: "document.close" }, /no command/],
    [{ do: "constructor" }, /no command/],
    [box("a", { code: "x" }), /code: is not known/],
    [box("a", { w: -1 }), /from 1/],
    [box("a", { w: "200" }), /must be a number/],
    [box("a", { fill: "red" }), /colour like/],
    [{ do: "shape.box", x: 1, y: 1, w: 5 }, /h: is missing/],
    [box("has space"), /short name/],
    [{ do: "photo.place", file: "../../secret.jpg", x: 0, y: 0, w: 9, h: 9 }, /plain file name/],
    [{ do: "photo.place", file: "/etc/secret.jpg", x: 0, y: 0, w: 9, h: 9 }, /plain file name/],
    [{ do: "document.export", file: "run.sh" }, /must end in/],
  ];
  for (const [step, why] of wrong) {
    const { ps, plans, log } = start();
    const result = await plans.run({ work: 1, steps: [fresh, step] });
    assert.equal(result.how, "refused", JSON.stringify(step));
    assert.match(result.why, why);
    assert.equal(ps.app.documents.length + log.played.length, 0);
  }
});

test("the user's own document is never changed", async () => {
  const { plans, Doc, Layer, log } = start();
  const users = new Doc("mine.psd", 500, 500);
  users.layers.push(new Layer(users, "pixel", "Photo"));
  const { id } = users.layers[0];
  for (const step of [box("a"), { do: "layer.delete", layer: id }, { do: "document.read" }]) {
    assert.match((await plans.run({ work: 1, steps: [step] })).why, /no document of Mikuda's/);
  }
  assert.equal((await plans.run({ work: 2, steps: [{ do: "document.open_copy" }, box("a")] })).how, "finished");
  assert.match((await plans.run({ work: 3, steps: [{ do: "layer.delete", layer: id }] })).why, /there is no layer/);
  assert.equal(users.layers.length, 1);
  assert.equal(log.saved.length, 0);
});

test("stop ends a plan between steps, and old work is refused", async () => {
  const { plans } = start();
  const result = await plans.run({ work: 5, steps: [fresh, box("a"), box("b")] }, (step) => step.as === "a" && plans.stop(5));
  assert.equal(result.how, "stopped");
  assert.equal(result.done.length, 2);
  assert.match((await plans.run({ work: 5, steps: [box("c")] })).why, /work is over/);
  assert.match((await plans.run({ work: 4, steps: [box("c")] })).why, /work is over/);
  assert.equal((await plans.run({ work: 6, steps: [box("c")] })).how, "finished");
});

test("a failed step says which one, is not repeated, and lets history go", async () => {
  let tries = 0;
  const { plans, log } = start({ onPlay: (d) => (d._obj === "autoCutout" ? (tries += 1, { _obj: "error", message: "no subject" }) : null) });
  const result = await plans.run({ work: 1, steps: [fresh, box("a"), { do: "photo.cutout", layer: "a" }, box("b")] });
  assert.deepEqual([result.how, result.step, tries], ["failed", 3, 1]);
  assert.match(result.why, /photo.cutout: no subject/);
  assert.equal(log.history.filter((each) => each.startsWith("hold")).length, 1);
  assert.equal(log.history.filter((each) => each.startsWith("release")).length, 1);
  assert.equal((await plans.run({ work: 1, steps: [box("b")] })).how, "finished");
});

test("a busy Photoshop is said in plain words, and one plan runs at a time", async () => {
  assert.match((await start({ busy: true }).plans.run({ work: 1, steps: [fresh] })).why, /Photoshop is busy/);
  const { plans } = start();
  const both = await Promise.all([plans.run({ work: 1, steps: [fresh] }), plans.run({ work: 1, steps: [fresh] })]);
  assert.deepEqual(both.map((each) => each.how), ["finished", "refused"]);
});

test("text is fitted and placed, and a missing font is refused with near ones", async () => {
  const { plans } = start({ fonts: ["Poppins-Bold"] });
  const text = (more) => ({ do: "text.add", text: "HIRING", font: "Poppins-Bold", ...more });
  const { done } = await plans.run({ work: 1, steps: [fresh, box("a"), text({ fit_w: 600, align: "center", x: 500, y: 50 }), text({ size: 20, center_in: "a" })] });
  assert.deepEqual([done[2].x, done[2].y, done[2].w].map(Math.round), [200, 50, 600]);
  assert.deepEqual([done[3].x + done[3].w / 2, done[3].y + done[3].h / 2].map(Math.round), [200, 150]);
  const missing = await plans.run({ work: 2, steps: [text({ font: "Poppins-Black", size: 20, x: 0, y: 0 })] });
  assert.match(missing.why, /Near: Poppins-Bold/);
});

test("a layer is placed by its middle and its feet", async () => {
  const { plans } = start();
  const move = (more) => ({ do: "layer.move", layer: "a", ...more });
  const { done } = await plans.run({ work: 1, steps: [fresh, box("a"), move({ h: 200, x: 500, align: "center", bottom: 900 })] });
  assert.deepEqual([done[2].x, done[2].y, done[2].w, done[2].h].map(Math.round), [300, 700, 400, 200]);
  assert.match((await plans.run({ work: 2, steps: [move({ y: 1, bottom: 2 })] })).why, /y or bottom/);
});

test("new things go in front, also after a group or a clip was used", async () => {
  const { ps, plans } = start();
  const result = await plans.run({ work: 1, steps: [
    fresh, box("a"), box("b"), { do: "layer.group", as: "g", layers: ["b"], name: "Both" }, { do: "layer.clip", layer: "a", inside: "ground" },
    { do: "layer.blur", layer: "b", radius: 3 }, box("c", { name: "Last" }), { do: "layer.move", layer: "b", x: 0, y: 0 },
  ] });
  assert.equal(result.how, "finished", result.why);
  assert.equal(ps.app.activeDocument.layers[0].name, "Last");
  assert.deepEqual([result.done[7].x, result.done[7].y], [0, 0]);
});

test("nothing comes between a layer and what is clipped to it", async () => {
  const { ps, plans } = start();
  const result = await plans.run({ work: 1, steps: [
    fresh, box("a", { name: "A" }), box("in", { name: "In" }), { do: "layer.clip", layer: "in", inside: "a" },
    { do: "layer.copy", as: "copy", layer: "a", name: "Copy" }, box("b", { name: "B" }), { do: "layer.order", layer: "b", above: "a" },
  ] });
  assert.equal(result.how, "finished", result.why);
  const seen = (layers) => layers.map((each) => `${each.name}${each.isClippingMask ? "*" : ""}`);
  const { layers } = ps.app.activeDocument;
  assert.deepEqual(seen(layers), ["Copy", "B", "In*", "A", "Background"]);
  const more = await plans.run({ work: 2, steps: [
    box("in2", { name: "In2" }), { do: "layer.clip", layer: "in2", inside: "a" }, { do: "layer.order", layer: "a", above: "copy" },
    { do: "layer.blur", layer: "a", radius: 2 }, { do: "layer.group", as: "g", layers: ["a"], name: "G" },
  ] });
  assert.equal(more.how, "finished", more.why);
  assert.deepEqual(seen(layers), ["G", "Copy", "B", "Background"]);
  assert.deepEqual(seen(layers[0].layers), ["In*", "In2*", "A"]);
  assert.match((await plans.run({ work: 3, steps: [{ do: "layer.clip", layer: "b", inside: "b" }] })).why, /to itself/);
});

test("a new layer is never clipped by what was made before it", async () => {
  const { ps, plans } = start();
  const result = await plans.run({ work: 1, steps: [
    fresh, box("a", { name: "A" }), { do: "layer.adjust", layer: "a", hue: { saturation: -50 }, name: "Calm" }, box("b", { name: "B" }),
  ] });
  assert.equal(result.how, "finished", result.why);
  const seen = ps.app.activeDocument.layers.map((each) => `${each.name}${each.isClippingMask ? "*" : ""}`);
  assert.deepEqual(seen, ["B", "Calm*", "A", "Background"]);
});

test("a photo is cut out with nothing else in sight, and all comes back", async () => {
  for (const fails of [false, true]) {
    let seen;
    const world = start({ onPlay: (d) => {
      if (d._obj !== "autoCutout") return null;
      seen = world.ps.app.activeDocument.layers.filter((each) => each.visible).map((each) => each.name);
      return fails ? { _obj: "error", message: "no subject" } : null;
    } });
    const result = await world.plans.run({ work: 1, steps: [fresh, box("a", { name: "A" }), box("b", { name: "B" }), { do: "photo.cutout", layer: "a" }] });
    assert.equal(result.how, fails ? "failed" : "finished", result.why);
    assert.deepEqual(seen, ["A"]);
    assert.ok(world.ps.app.activeDocument.layers.every((each) => each.visible));
  }
});

test("styles that Photoshop drops are noticed", async () => {
  const { plans } = start({ onPlay: (d) => (d._obj === "get" ? { layerEffects: {} } : null) });
  const result = await plans.run({ work: 1, steps: [fresh, { do: "style.set", layer: "ground", shadow: {} }] });
  assert.match(result.why, /did not take: dropShadow/);
});

test("a curve goes through its points and an arrow looks along it", () => {
  const points = words.smooth([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }]);
  assert.equal(points[0].before, undefined);
  assert.ok(points[1].before.x < 50 && points[1].after.x > 50);
  const [tip, ...back] = words.arrowHead(points, 10);
  assert.ok(Math.abs(tip.x - 110) < 1e-9 && back.every((each) => each.x < 100));
});

test("every command has words for the brain, and none runs free code", () => {
  assert.equal(Object.keys(COMMANDS).length, 25);
  for (const [name, command] of Object.entries(COMMANDS)) assert.ok(command.about && command.values, name);
  for (const name of fs.readdirSync(folder).filter((each) => each.endsWith(".js"))) {
    assert.doesNotMatch(fs.readFileSync(path.join(folder, name), "utf8"), /\beval\(|new Function|AdobeScriptAutomation/, name);
  }
});

test("the plugin may reach only Mikuda on this computer, and no files outside its own folder", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(folder, "manifest.json"), "utf8"));
  assert.deepEqual(manifest.requiredPermissions, { network: { domains: [require(path.join(folder, "line.js")).ADDRESS] } });
  assert.equal(manifest.version, require(path.join(folder, "about.js")).VERSION);
});

test("a file is never replaced, and only the test's own files are removed", async () => {
  const there = new Map([["hiring.png", {}]]);
  const entry = (name) => ({ name, delete: async () => there.delete(name) });
  const data = {
    getEntry: async (name) => { if (!there.has(name)) throw new Error("none"); return entry(name); },
    createFile: async (name, { overwrite }) => { assert.ok(!overwrite && !there.has(name)); there.set(name, {}); return entry(name); },
  };
  const files = require(path.join(folder, "files.js")).ownFiles({
    localFileSystem: { getDataFolder: async () => data, createSessionToken: (each) => each.name },
  });
  assert.equal((await files.create("hiring.png")).name, "hiring-2.png");
  assert.equal((await files.create("hiring.png")).name, "hiring-3.png");
  await files.create("mikuda-test-1.jpg");
  await files.remove("hiring.png");
  await files.remove("mikuda-test-1.jpg");
  assert.deepEqual([...there.keys()], ["hiring.png", "hiring-2.png", "hiring-3.png"]);
  await assert.rejects(files.token("none.jpg"), /there is no file/);
});
