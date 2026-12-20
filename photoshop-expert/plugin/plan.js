// Runs a whole plan: many commands in one message, one undo. It looks for
// Stop between steps, and never does a step again.

const { Refused } = require("./check.js");
const { COMMANDS } = require("./commands.js");
const { Tools, busy } = require("./tools.js");

const MOST = 200;

class Plans {
  constructor(ps, files) {
    this.ps = ps;
    this.tools = new Tools(ps, files);
    this.newest = 0;
    this.stopped = 0;
    this.running = false;
  }

  // Work up to this number is over. Nothing more of it is done.
  stop(work) {
    if (Number.isInteger(work)) this.stopped = Math.max(this.stopped, work);
  }

  // Every step is checked before the first one runs.
  read(plan) {
    if (!plan || typeof plan !== "object") throw new Refused("a plan is needed");
    for (const key of Object.keys(plan)) if (!["work", "steps"].includes(key)) throw new Refused(`plan.${key}: is not known here`);
    if (!Number.isInteger(plan.work) || plan.work < 1) throw new Refused("work: must be a whole number from 1");
    if (!Array.isArray(plan.steps) || !plan.steps.length || plan.steps.length > MOST) throw new Refused(`steps: must have 1 to ${MOST} steps`);
    return plan.steps.map((step, at) => {
      const where = `step ${at + 1}`;
      if (!step || typeof step !== "object") throw new Refused(`${where}: must be a group of values`);
      const { do: name, as, ...values } = step;
      if (!Object.prototype.hasOwnProperty.call(COMMANDS, name)) throw new Refused(`${where}: there is no command ${JSON.stringify(name)}`);
      if (as !== undefined && (typeof as !== "string" || !/^[A-Za-z][\w-]{0,39}$/.test(as))) {
        throw new Refused(`${where}: "as" must be a short name of letters, numbers, _ or -`);
      }
      return { name, as, values: COMMANDS[name].check.check(values, `${where} ${name}`) };
    });
  }

  // `seen` hears about each step as it is done.
  async run(plan, seen = () => {}) {
    const done = [];
    const end = (how, why) => ({ work: plan && plan.work, how, done, ...(why ? { why, step: done.length + 1 } : {}) });
    let steps;
    try {
      steps = this.read(plan);
    } catch (error) {
      return end("refused", error.message);
    }
    if (this.running) return end("refused", "another plan is running");
    if (plan.work < this.newest || plan.work <= this.stopped) return end("refused", "that work is over");
    this.newest = plan.work;
    this.running = true;
    try {
      return await this.ps.core.executeAsModal((context) => this.steps(steps, plan.work, context, done, end, seen), { commandName: "Mikuda" });
    } catch (error) {
      return end("failed", error && error.number === 9 ? busy : String((error && error.message) || error));
    } finally {
      this.running = false;
    }
  }

  async steps(steps, work, context, done, end, seen) {
    let history = null;
    const hold = async () => {
      if (history !== null || !this.tools.mine.has(this.tools.now)) return;
      const open = [...this.ps.app.documents].some((each) => each.id === this.tools.now);
      if (open) history = await context.hostControl.suspendHistory({ documentID: this.tools.now, name: "Mikuda" });
    };
    const release = async () => {
      if (history !== null) await context.hostControl.resumeHistory(history, true);
      history = null;
    };
    try {
      for (const { name, as, values } of steps) {
        if (context.isCancelled || work <= this.stopped) return end("stopped", "stopped by the user");
        // A document is made or left with no history held.
        if (name === "document.new" || name === "document.open_copy") await release();
        else await hold();
        let answer;
        try {
          answer = await COMMANDS[name].run(this.tools, values);
          if (as && answer.id !== undefined) this.tools.name(as, answer.id);
        } catch (error) {
          const how = context.isCancelled ? "stopped" : error instanceof Refused ? "refused" : "failed";
          return end(how, `${name}: ${(error && error.message) || error}`);
        }
        const step = { do: name, ...(as ? { as } : {}), ...answer };
        done.push(step);
        seen(step);
      }
      return end("finished");
    } finally {
      await release();
    }
  }
}

module.exports = { Plans };
