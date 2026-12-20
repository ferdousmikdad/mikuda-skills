const ps = require("photoshop");
const { storage } = require("uxp");
const { Plans } = require("./plan.js");
const { ownFiles } = require("./files.js");
const { selfTest } = require("./selftest.js");

const plans = new Plans(ps, ownFiles(storage));
let work = 0;

document.addEventListener("DOMContentLoaded", () => {
  const part = (id) => document.getElementById(id);
  const say = (words) => { part("say").textContent = words; };
  let testing = false;

  part("stop").addEventListener("click", () => plans.stop(work));
  part("test").addEventListener("click", async () => {
    if (testing) return;
    testing = true;
    work += 1;
    part("list").innerHTML = "";
    part("picture").style.display = "none";
    say("Testing…");
    const ticked = new Set();
    try {
      const result = await selfTest(plans, work, (step) => {
        if (ticked.has(step.do)) return;
        ticked.add(step.do);
        const line = document.createElement("div");
        line.textContent = `✓ ${step.do}`;
        part("list").appendChild(line);
      });
      say(result.good ? `Everything works: ${ticked.size} commands.` : `Not everything works. ${result.why || `Not tried: ${result.untried.join(", ")}`}`);
      if (result.picture) {
        part("picture").src = `data:image/jpeg;base64,${result.picture}`;
        part("picture").style.display = "block";
      }
    } catch (error) {
      say(`The test stopped: ${(error && error.message) || error}`);
    } finally {
      testing = false;
    }
  });
});
