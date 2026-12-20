// The plugin's line with a pretend Photoshop, for Mikuda's own test:
// node tools/pretend-panel.js <port> <code>. Ends when Mikuda forgets it.

const path = require("node:path");

const folder = path.join(__dirname, "../photoshop-expert/plugin");
const { Line } = require(path.join(folder, "line.js"));
const { Plans } = require(path.join(folder, "plan.js"));
const { selfTest } = require(path.join(folder, "selftest.js"));
const { pretend } = require("../tests/pretend.js");

const [port, code] = process.argv.slice(2);
// The example's fonts.
const { ps, files } = pretend({ fonts: ["Arial-Black", "Arial-BoldMT", "ArialMT"] });
let secret = null;
const line = new Line({
  // Never the real port, as a real Mikuda may be listening there.
  Socket: class { constructor() { return new WebSocket(`ws://127.0.0.1:${port}`); } },
  selfTest, photoshop: "pretend", makePlans: () => new Plans(ps, files),
  keep: { get: async () => secret, set: async (value) => { secret = value; }, remove: async () => { secret = null; } },
  changed(state, why) {
    if (state === "code" && why === "Disconnected in Mikuda.") process.exit(0);
    if (state === "code" || state === "off") { console.error(state, why); process.exit(1); }
  },
});
line.pair(code);
setTimeout(() => process.exit(2), 60000);
