const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { made, skill } = require("../tools/build.js");
const { Session } = require(path.join(skill, "script/session.js"));
const { COMMANDS } = require(path.join(skill, "plugin/commands.js"));
const { pretend } = require("./pretend.js");

// Mikuda at the other end of the folder, and a clock that only rests move.
function rig({ mine, world = pretend(), files = {}, dead = false } = {}) {
  const disk = new Map(Object.entries(files));
  let clock = 0;
  const heard = () => [...disk].filter(([name]) => name.startsWith("heard-")).sort((a, b) => parseInt(a[0].slice(6), 10) - parseInt(b[0].slice(6), 10)).map(([, text]) => JSON.parse(text));
  const session = new Session({
    ps: world.ps, files: world.files, start: { mine }, photoshop: "28.0.1", now: () => clock,
    folder: {
      read: async (name) => (name === "alive" && !dead ? String(clock) : disk.has(name) ? disk.get(name) : null),
      write: async (name, text) => void disk.set(name, text),
    },
    rest: (time) => { clock += time; return new Promise((then) => setImmediate(then)); },
  });
  return { ...world, world, disk, heard, session, clock: () => clock };
}
const fresh = { do: "document.new", as: "ground", width: 100, height: 100 };
const box = { do: "shape.box", as: "label", x: 1, y: 1, w: 9, h: 9, fill: "#463A96" };
const say = (what) => JSON.stringify(what);

test("a session says hello, runs plans in order and ends with bye", async () => {
  const it = rig({ files: {
    "say-1.json": say({ do: "plan", number: 1, work: 5, steps: [fresh, box] }),
    "say-2.json": say({ do: "plan", number: 2, work: 5, steps: [{ ...box, as: "two" }] }),
    "say-3.json": say({ do: "bye" }),
  } });
  await it.session.go();
  const heard = it.heard();
  assert.deepEqual([heard[0].hello, heard[0].speaks, heard[0].photoshop], [true, 1, "28.0.1"]);
  assert.deepEqual(heard.filter((each) => each.step).map((each) => [each.number, each.step.as]), [[1, "ground"], [1, "label"], [2, "two"]]);
  const results = heard.filter((each) => each.result);
  assert.deepEqual(results.map((each) => each.result.how), ["finished", "finished"]);
  assert.equal(results[0].result.done, undefined);
  assert.deepEqual(Object.keys(results[1].mine[0].names), ["ground", "label", "two"]);
  assert.deepEqual(heard.at(-1), { ended: true, why: "" });
});

test("a script that starts after its work is over does nothing", async () => {
  const it = rig({ files: { stop: "", "say-1.json": say({ do: "plan", number: 1, work: 1, steps: [fresh] }) } });
  await it.session.go();
  assert.deepEqual([it.heard().length, it.ps.app.documents.length], [0, 0]);
});

test("stop is heard in the middle of a plan", async () => {
  let it;
  let count = 0;
  const world = pretend({ onPlay: () => { count += 1; if (count === 2) it.disk.set("stop", ""); } });
  const make = world.ps.action.batchPlay;
  // As in the real one, every step takes some turns.
  world.ps.action.batchPlay = async (words) => { for (let turn = 0; turn < 8; turn += 1) await new Promise((then) => setImmediate(then)); return make(words); };
  it = rig({ world, files: { "say-1.json": say({ do: "plan", number: 1, work: 1, steps: [fresh, ...Array.from({ length: 30 }, (_, at) => ({ ...box, as: `b${at}` }))] }) } });
  await it.session.go();
  const heard = it.heard();
  assert.equal(heard.find((each) => each.result).result.how, "stopped");
  assert.ok(heard.filter((each) => each.step).length < 8);
  assert.equal(heard.at(-1).ended, true);
});

test("without Mikuda it ends by itself, so Photoshop is never left busy", async () => {
  const it = rig({ dead: true });
  await it.session.go();
  assert.ok(it.clock() >= 15000 && it.clock() < 17000, `${it.clock()}`);
  assert.equal(it.heard().at(-1).ended, true);
});

test("the last design is known again, and a document of the person never is", async () => {
  const first = rig({ files: { "say-1.json": say({ do: "plan", number: 1, work: 1, steps: [fresh, box] }), "say-2.json": say({ do: "bye" }) } });
  await first.session.go();
  const { mine } = first.heard().find((each) => each.result);
  const change = { "say-1.json": say({ do: "plan", number: 1, work: 2, steps: [{ do: "layer.move", layer: "label", x: 40, y: 40 }] }), "say-2.json": say({ do: "bye" }) };
  const again = rig({ world: first.world, mine, files: change });
  await again.session.go();
  assert.equal(again.heard().find((each) => each.result).result.how, "finished");

  // The same number, after Photoshop started again, is another document.
  const other = pretend();
  const theirs = new other.Doc("holiday", 100, 100);
  theirs.id = mine[0].doc;
  theirs.layers.push(new other.Layer(theirs, "pixel", "Sea"));
  const wrong = rig({ world: other, mine, files: change });
  await wrong.session.go();
  assert.equal(wrong.heard().find((each) => each.result).result.how, "refused");
});

test("a broken or unknown message runs nothing", async () => {
  const it = rig({ files: { "say-1.json": say({ do: "run", number: 1, code: "1" }), "say-2.json": say({ do: "bye" }) } });
  await it.session.go();
  assert.equal(it.heard().length, 2);
});

test("the test runs in a session too", async () => {
  const it = rig({ files: { "say-1.json": say({ do: "test", number: 1, work: 1 }), "say-2.json": say({ do: "bye" }) } });
  await it.session.go();
  const told = it.heard();
  assert.equal(told.find((each) => each.result).result.good, true);
  assert.equal(new Set(told.filter((each) => each.step).map((each) => each.step.do)).size, Object.keys(COMMANDS).length);
});

test("the made files are up to date: run node tools/build.js", () => {
  for (const [name, make] of Object.entries(made)) assert.ok(fs.readFileSync(path.join(skill, name), "utf8") === make(), name);
});
