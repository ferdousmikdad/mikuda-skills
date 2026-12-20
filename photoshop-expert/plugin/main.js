const ps = require("photoshop");
const { storage, versions, host } = require("uxp");
const { Plans } = require("./plan.js");
const { ownFiles } = require("./files.js");
const { selfTest } = require("./selftest.js");
const { Line } = require("./line.js");

const files = ownFiles(storage);
const makePlans = () => new Plans(ps, files);
const SECRET = "mikuda-line";
const keep = {
  async get() {
    const kept = await storage.secureStorage.getItem(SECRET);
    return kept && kept.length ? String.fromCharCode(...kept) : null;
  },
  set: (secret) => storage.secureStorage.setItem(SECRET, secret),
  remove: () => storage.secureStorage.removeItem(SECRET),
};
const WORDS = {
  connected: "Connected to Mikuda.",
  looking: "Looking for Mikuda…",
  code: "Not connected yet.",
  off: "Not connected.",
};

document.addEventListener("DOMContentLoaded", () => {
  const part = (id) => document.getElementById(id);
  const say = (words) => { part("say").textContent = words; };

  const line = new Line({
    Socket: WebSocket, keep, makePlans, selfTest, photoshop: (host && host.version) || (versions && versions.uxp) || "",
    changed(state, why) {
      part("line").textContent = [WORDS[state], why].filter(Boolean).join(" ");
      part("pair").style.display = state === "code" ? "block" : "none";
    },
  });
  part("connect").addEventListener("click", () => line.pair(part("code").value || ""));
  line.start().catch((error) => { part("line").textContent = `The connection could not start: ${error.message}`; });

  let mine = null;
  part("stop").addEventListener("click", () => {
    for (const plans of [mine, line.plans]) if (plans) plans.stop(plans.newest);
  });
  part("test").addEventListener("click", async () => {
    if (mine) return;
    if (line.plans && line.plans.running) { say("Mikuda is working now. Try again after it."); return; }
    mine = makePlans();
    part("list").innerHTML = "";
    part("picture").style.display = "none";
    say("Testing…");
    const ticked = new Set();
    try {
      const result = await selfTest(mine, 1, (step) => {
        if (ticked.has(step.do)) return;
        ticked.add(step.do);
        const row = document.createElement("div");
        row.textContent = `✓ ${step.do}`;
        part("list").appendChild(row);
      });
      say(result.good ? `Everything works: ${ticked.size} commands.` : `Not everything works. ${result.why || `Not tried: ${result.untried.join(", ")}`}`);
      if (result.picture) {
        part("picture").src = `data:image/jpeg;base64,${result.picture}`;
        part("picture").style.display = "block";
      }
    } catch (error) {
      say(`The test stopped: ${(error && error.message) || error}`);
    } finally {
      mine = null;
    }
  });
});
