const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const folder = path.join(__dirname, "../photoshop-expert/plugin");
const { Line, ADDRESS } = require(path.join(folder, "line.js"));
const { Plans } = require(path.join(folder, "plan.js"));
const { selfTest } = require(path.join(folder, "selftest.js"));
const { commandsInWords } = require(path.join(folder, "about.js"));
const { COMMANDS } = require(path.join(folder, "commands.js"));
const { pretend } = require("./pretend.js");

// A pretend Mikuda at the other end of every socket.
function rig({ secret = null } = {}) {
  const world = pretend();
  const sockets = [];
  const states = [];
  const waits = [];
  const kept = { secret };
  class Socket {
    constructor(address) { assert.equal(address, ADDRESS); this.sent = []; this.open = true; sockets.push(this); }
    send(text) { this.sent.push(JSON.parse(text)); }
    close() { this.open = false; }
    say(what) { return this.onmessage({ data: typeof what === "string" ? what : JSON.stringify(what) }); }
    last() { return this.sent[this.sent.length - 1]; }
  }
  const line = new Line({
    Socket, selfTest, photoshop: "28.0.1", makePlans: () => new Plans(world.ps, world.files),
    keep: { get: async () => kept.secret, set: async (value) => { kept.secret = value; }, remove: async () => { kept.secret = null; } },
    changed: (state) => states.push(state), later: (then) => waits.push(then),
  });
  return { ...world, line, sockets, states, waits, kept };
}
const connect = async (world) => {
  await world.line.start();
  const socket = world.sockets.at(-1);
  socket.onopen();
  await socket.say({ welcome: true });
  return socket;
};
const fresh = { do: "document.new", as: "ground", width: 100, height: 100 };

test("the first time a code is typed, and the secret is kept", async () => {
  const world = rig();
  await world.line.start();
  assert.deepEqual([world.line.state, world.sockets.length], ["code", 0]);
  world.line.pair("abc");
  assert.equal(world.sockets.length, 0);
  world.line.pair("abcd-efgh");
  const [socket] = world.sockets;
  socket.onopen();
  assert.equal(socket.last().code, "ABCDEFGH");
  await socket.say({ welcome: true, secret: "s3cret" });
  assert.deepEqual([world.kept.secret, world.line.state], ["s3cret", "connected"]);
  assert.ok(socket.last().about.commands.includes("shape.box"));
});

test("a refused secret is forgotten, and nothing runs before the welcome", async () => {
  const world = rig({ secret: "old" });
  await world.line.start();
  const [socket] = world.sockets;
  socket.onopen();
  assert.equal(socket.last().secret, "old");
  await socket.say({ do: "plan", number: 1, work: 1, steps: [fresh] });
  await socket.say("not json");
  assert.equal(world.ps.app.documents.length, 0);
  await socket.say({ no: "secret" });
  assert.deepEqual([world.kept.secret, world.line.state, socket.open], [null, "code", false]);
});

test("a plan tells each step and its end, and stop reaches it", async () => {
  const world = rig({ secret: "x" });
  const socket = await connect(world);
  await socket.say({ do: "plan", number: 7, work: 3, steps: [fresh, { do: "document.picture" }] });
  const told = socket.sent.slice(2);
  assert.ok(told.every((each) => each.number === 7));
  assert.deepEqual(told.map((each) => (each.step ? each.step.do : each.result.how)), ["document.new", "document.picture", "finished"]);
  assert.ok(told[1].step.jpeg);
  await socket.say({ do: "stop", work: 3 });
  await socket.say({ do: "plan", number: 8, work: 3, steps: [fresh] });
  assert.equal(socket.last().result.how, "refused");
  await socket.say({ do: "run", code: "1" });
  assert.equal(socket.last().number, 8);
});

test("the test runs over the line", async () => {
  const world = rig({ secret: "x" });
  const socket = await connect(world);
  await socket.say({ do: "test", number: 2, work: 1 });
  assert.equal(socket.last().result.good, true, socket.last().result.why);
  assert.equal(world.ps.app.documents.length, 0);
});

test("when Mikuda closes the plan ends, and a new Mikuda counts from 1 again", async () => {
  const world = rig({ secret: "x" });
  const socket = await connect(world);
  await socket.say({ do: "plan", number: 1, work: 40, steps: [fresh] });
  const old = world.line.plans;
  socket.onclose();
  assert.equal((await old.run({ work: 41, steps: [fresh] })).how, "refused");
  assert.deepEqual([world.line.state, world.waits.length], ["looking", 1]);
  world.waits[0]();
  await new Promise((done) => setImmediate(done));
  const next = world.sockets.at(-1);
  next.onopen();
  await next.say({ welcome: true });
  await next.say({ do: "plan", number: 1, work: 1, steps: [fresh] });
  assert.equal(next.last().result.how, "finished");
});

test("forget in Mikuda ends the line here too", async () => {
  const world = rig({ secret: "x" });
  await (await connect(world)).say({ do: "forget" });
  assert.deepEqual([world.kept.secret, world.line.state], [null, "code"]);
});

test("the commands are told in words, whole and short", () => {
  const words = commandsInWords();
  for (const name of Object.keys(COMMANDS)) assert.ok(words.includes(`\n${name} {`), name);
  assert.doesNotMatch(words, /undefined|\[object/);
  assert.ok(words.length < 9000, `${words.length} letters`);
});
