const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const folder = path.join(__dirname, "../photoshop-expert/plugin");
const { COMMANDS } = require(path.join(folder, "commands.js"));
const { Plans } = require(path.join(folder, "plan.js"));
const { selfTest } = require(path.join(folder, "selftest.js"));
const words = require(path.join(folder, "words.js"));
const light = require(path.join(folder, "light.js"));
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
  assert.equal(Object.keys(COMMANDS).length, 31);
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

test("an orange photo on a blue design is noticed, named and balanced", async () => {
  const colours = { photo: [219, 163, 128], all: [95, 117, 180] };
  const { ps, plans, log } = start({ colours });
  const look = { do: "document.picture", width: 300 };
  const photo = [fresh, { do: "photo.place", as: "man", file: "man.jpg", x: 100, y: 100, w: 600, h: 800, name: "Man" }, { do: "photo.cutout", layer: "man" }];
  const seen = await plans.run({ work: 1, steps: [...photo, look] });
  assert.equal(seen.how, "finished", seen.why);
  assert.match(seen.done[3].wrong.join(), /Man .*too warm.*photo\.match/);
  const result = await plans.run({ work: 1, steps: [{ do: "photo.match", layer: "man" }] });
  assert.equal(result.how, "finished", result.why);
  assert.ok(result.done[0].too_warm_before > 20);
  const { adjustment } = log.played.findLast((each) => each.using && each.using._obj === "adjustmentLayer").using.type;
  assert.deepEqual(adjustment.map((each) => each.channel._value), ["red", "green", "blue"]);
  assert.ok(ps.app.activeDocument.layers[0].isClippingMask);
  // The same light as the design: nothing to say.
  colours.photo = [150, 139, 135];
  assert.equal((await plans.run({ work: 1, steps: [look] })).done[0].wrong, undefined);
});

test("the balance takes the cast away, keeps the order of light, and goes both ways", () => {
  const through = (curves, dot) => dot.map((value, at) => {
    const next = curves[at].findIndex((each) => each.from >= value);
    const [a, b] = [curves[at][Math.max(0, next - 1)], curves[at][next]];
    return b.from === a.from ? b.to : a.to + ((b.to - a.to) * (value - a.from)) / (b.from - a.from);
  });
  for (const [on, ground] of [[[219, 163, 128], [95, 117, 180]], [[120, 150, 210], [220, 140, 60]]]) {
    const curves = light.matchCurves(on, ground, 100);
    assert.ok(Math.abs(light.offBy(through(curves, on), ground)) < Math.abs(light.offBy(on, ground)) * 0.35);
    for (const curve of curves) for (let at = 1; at < curve.length; at += 1) assert.ok(curve[at].to > curve[at - 1].to);
  }
  assert.equal(light.lightOn([[0, 0, 0]]), null);
});

test("textures stay grey around the middle, and a ribbon has no sharp corner inside a bend", () => {
  for (const kind of ["wall", "paper", "grain"]) {
    const dots = light.texture(kind, 90, 60, 50);
    assert.equal(dots.length, 90 * 60 * 3);
    assert.ok(Math.abs(dots.reduce((sum, each) => sum + each, 0) / dots.length - 128) < 12, kind);
    assert.ok(new Set(dots).size > 10, kind);
    assert.deepEqual(dots, light.texture(kind, 90, 60, 50));
  }
  const outline = light.band([{ x: 0, y: 0, width: 300 }, { x: 400, y: 100, width: 300 }, { x: 0, y: 220, width: 300 }]);
  assert.ok(outline.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y)));
  const straight = light.band([{ x: 0, y: 0, width: 100 }, { x: 100, y: 0, width: 100 }]);
  assert.deepEqual([straight[0].y, straight[straight.length - 1].y].map(Math.round), [-50, 50]);
});

test("a tight bend leaves no loop in a ribbon", () => {
  const outline = light.band([{ x: 0, y: 0, width: 300 }, { x: 900, y: 420, width: 260 }, { x: 60, y: 800, width: 340 }]);
  const across = (a, b, c, d) => {
    const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  };
  let crossings = 0;
  for (let i = 0; i < outline.length - 1; i += 1) for (let j = i + 2; j < outline.length - 1; j += 1) if (across(outline[i], outline[i + 1], outline[j], outline[j + 1])) crossings += 1;
  assert.equal(crossings, 0);
});

test("a picture is pulled to its four corners, the right way round", async () => {
  // Red, green over blue, white.
  const four = { data: Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255]), parts: 3, width: 2, height: 2 };
  const corners = [{ x: 10, y: 20 }, { x: 70, y: 30 }, { x: 60, y: 90 }, { x: 15, y: 70 }];
  assert.ok(light.isRound(corners));
  assert.ok(!light.isRound([corners[0], corners[2], corners[1], corners[3]]));
  const { dots, left, top, width, height } = light.pull(four, corners);
  assert.deepEqual([left, top, width, height], [10, 20, 60, 70]);
  const dot = (x, y) => [...dots.slice(((y - top) * width + x - left) * 4, ((y - top) * width + x - left) * 4 + 4)];
  assert.ok(dot(14, 25)[0] > 200 && dot(66, 33)[1] > 200 && dot(18, 68)[2] > 200);
  assert.ok(dot(58, 86).every((each) => each > 180));
  assert.equal(dot(68, 88)[3], 0);

  const { ps, plans } = start();
  const result = await plans.run({ work: 1, steps: [
    fresh, box("a", { name: "Screen" }), box("b", { name: "B" }), { do: "layer.fit", layer: "a", corners }, { do: "layer.blend", layer: "a", opacity: 90 },
  ] });
  assert.equal(result.how, "finished", result.why);
  assert.deepEqual(ps.app.activeDocument.layers.map((each) => each.name), ["B", "Screen", "Background"]);
  assert.deepEqual([result.done[3].x, result.done[3].y, result.done[3].w, result.done[3].h], [10, 20, 60, 70]);
  assert.equal(result.done[4].id, result.done[3].id);
});

test("masks by points, corners and plain grounds say what is wrong", async () => {
  const { plans } = start();
  const at = (x, y) => ({ x, y });
  const why = async (step) => (await plans.run({ work: 1, steps: [fresh, box("a"), step] })).why;
  assert.match(await why({ do: "layer.mask", layer: "a", x: 1, y: 1 }), /x, y, w and h, or points/);
  assert.match(await why({ do: "layer.mask", layer: "a", x: 1, points: [at(0, 0), at(9, 0), at(9, 9)] }), /or points/);
  assert.match(await why({ do: "layer.fit", layer: "a", corners: [at(0, 0)] }), /4 to 4/);
  assert.match(await why({ do: "layer.adjust", layer: "a", balance: {}, hue: {} }), /one of hue, levels, curve or balance/);
  assert.equal(await why({ do: "photo.cutout", layer: "a", how: "plain" }), undefined);
  // Larger than the document: only places that can be seen are touched.
  const world = start();
  const big = await world.plans.run({ work: 1, steps: [fresh, box("a", { x: -500, y: -500, w: 3000, h: 3000 }), { do: "photo.cutout", layer: "a", how: "plain" }] });
  assert.equal(big.how, "finished", big.why);
  const spots = world.log.played.filter((each) => each.to && each.to._obj === "paint").flatMap((each) => [each.to.horizontal._value, each.to.vertical._value]);
  assert.ok(spots.length === 8 && spots.every((each) => each > 0 && each < 1000));
});

test("a cutout's edge is pulled in, softened and tinted, and only a cutout's", async () => {
  const { ps, plans, log } = start({ colours: { all: [20, 30, 90] } });
  const result = await plans.run({ work: 1, steps: [
    fresh, box("a"), { do: "photo.cutout", layer: "a" }, { do: "style.set", layer: "a", shadow: {} },
    { do: "photo.edges", layer: "a", shrink: 2, soft: 1 },
  ] });
  assert.equal(result.how, "finished", result.why);
  const played = log.played.map((each) => each._obj);
  assert.ok(["contract", "feather", "delete"].every((each) => played.includes(each)));
  assert.equal(result.done[4].edge, "#141e5a");
  const it = ps.app.activeDocument.layers[0];
  assert.ok(it.masked);
  // The shadow it had stays; the edge is tinted in normal mode.
  assert.ok(it.effects.dropShadow && it.effects.innerGlow);
  assert.equal(it.effects.innerGlow.mode._value, "normal");
  const none = await plans.run({ work: 2, steps: [box("b"), { do: "photo.edges", layer: "b" }] });
  assert.match(none.why, /no cutout/);
});

test("glass shows what is behind it, blurred, clipped in its box, in one group", async () => {
  const { ps, plans, log } = start();
  const result = await plans.run({ work: 1, steps: [
    fresh, box("a", { name: "A" }), { do: "effect.glass", as: "glass", x: 50, y: 50, w: 300, h: 200, name: "Card" },
    box("after", { name: "After" }),
  ] });
  assert.equal(result.how, "finished", result.why);
  assert.ok(log.played.some((each) => each._obj === "mergeVisible" && each.duplicate));
  assert.ok(log.played.some((each) => each._obj === "gaussianBlur"));
  const { layers } = ps.app.activeDocument;
  const seen = (list) => list.map((each) => `${each.name}${each.isClippingMask ? "*" : ""}`);
  assert.deepEqual(seen(layers), ["After", "Card", "A", "Background"]);
  assert.deepEqual(seen(layers[1].layers), ["Card tint", "Card behind*", "Card shape"]);
  assert.equal(layers[1].layers[0].fillOpacity, 12);
  assert.ok(layers[1].layers[0].effects.frameFX && layers[1].layers[2].effects.dropShadow);
});

test("with a photo, the test then makes the banner, which stays open and is Mikuda's", async () => {
  const { ps, plans, log } = start();
  const result = await selfTest(plans, 1, () => {}, "mikuda-test-person.jpg", "mikuda-test-logo.png");
  assert.equal(result.why, undefined);
  assert.ok(result.good && result.banner);
  assert.deepEqual(ps.app.documents.map((each) => each.name), ["Mikuda by Ferdous Mikdad"]);
  const names = ps.app.activeDocument.layers.map((each) => each.name);
  for (const part of ["Maker", "Card", "Title", "Top", "Ferdous", "Mikuda face", "Dark below"]) assert.ok(names.includes(part), part);
  assert.ok(plans.tools.mine.has(ps.app.activeDocument.id));
  assert.ok(log.saved.every((each) => each.asCopy), "the banner is never saved");
  // Without the logo, no banner: the test alone.
  const alone = await selfTest(start().plans, 1, () => {}, "mikuda-test-person.jpg");
  assert.ok(alone.good && !alone.banner);
});
