// One piece of work in Photoshop. Mikuda opens this as a script; it waits
// for plans in a private folder and ends when the work ends. While it is
// open, Photoshop is busy, so it never stays without a reason.
//
// Files from Mikuda:  alive (changes all the time), stop, say-1.json, say-2.json, ...
// Files from here:    heard-1.json, heard-2.json, ...

const { SPEAKS, commandsInWords } = require("../plugin/about.js");
const { Plans } = require("../plugin/plan.js");
const { selfTest } = require("../plugin/selftest.js");

const TURN = 80;
// Mikuda was closed or is stuck: give Photoshop back.
const ALONE = 15000;
const LAYERS_KEPT = 400;

const every = (layers) => layers.flatMap((each) => [each, ...(each.layers ? every(each.layers) : [])]);

class Session {
  // `folder` is the folder of this piece of work: {read(name), write(name, text)}.
  constructor({ ps, files, folder, start, photoshop = "", now = Date.now, rest = (time) => new Promise((then) => setTimeout(then, time)) }) {
    Object.assign(this, { ps, folder, start, photoshop, now, rest });
    this.plans = new Plans(ps, files);
    this.told = 0;
    this.over = false;
    this.saving = Promise.resolve();
  }

  tell(what) {
    this.told += 1;
    const name = `heard-${this.told}.json`;
    this.saving = this.saving.then(() => this.folder.write(name, JSON.stringify(what)));
    return this.saving;
  }

  // Mikuda's documents from before, if they are still there. A number alone
  // proves nothing: Photoshop counts from the start again when it restarts.
  remember(mine) {
    const { tools } = this.plans;
    for (const { doc: id, names, layers } of Array.isArray(mine) ? mine : []) {
      const doc = [...this.ps.app.documents].find((each) => each.id === id);
      if (!doc || !layers.length) continue;
      const here = new Map(every([...doc.layers]).map((each) => [each.id, each.name]));
      const same = layers.filter(([layer, name]) => here.get(layer) === name).length;
      if (same * 2 < layers.length) continue;
      tools.mine.set(id, new Map(Object.entries(names)));
      tools.now = id;
    }
  }

  mine() {
    const { tools } = this.plans;
    const last = (id) => (id === tools.now ? 1 : 0);
    return [...this.ps.app.documents]
      .filter((doc) => tools.mine.has(doc.id))
      .sort((a, b) => last(a.id) - last(b.id))
      .map((doc) => ({
        doc: doc.id,
        names: Object.fromEntries(tools.mine.get(doc.id)),
        layers: every([...doc.layers]).slice(0, LAYERS_KEPT).map((each) => [each.id, each.name]),
      }));
  }

  // Stop is heard also while a plan runs.
  async watch() {
    let last = null;
    let heard = this.now();
    while (!this.over) {
      const [stop, alive] = [await this.folder.read("stop"), await this.folder.read("alive")];
      if (alive !== null && alive !== last) [last, heard] = [alive, this.now()];
      if (stop !== null || this.now() - heard > ALONE) {
        this.over = true;
        this.plans.stop(Number.MAX_SAFE_INTEGER);
        return;
      }
      await this.rest(TURN);
    }
  }

  async go() {
    // Photoshop may open a script late, when its work is long over.
    if ((await this.folder.read("stop")) !== null) return;
    const watching = this.watch();
    let why = "";
    try {
      this.remember(this.start.mine);
      await this.tell({ hello: true, speaks: SPEAKS, photoshop: this.photoshop });
      for (let next = 1; !this.over; ) {
        let said = null;
        try {
          said = JSON.parse(await this.folder.read(`say-${next}.json`));
        } catch {
          // Half written: look again.
        }
        if (!said) {
          await this.rest(TURN);
          continue;
        }
        next += 1;
        if (said.do === "bye") break;
        await this.answer(said);
      }
    } catch (error) {
      why = String((error && error.message) || error);
    }
    this.over = true;
    await watching;
    await this.tell({ ended: true, why }).catch(() => {});
  }

  // Only these two. Nothing here can run anything but a checked plan.
  async answer({ do: what, number, work, steps, person, logo }) {
    const send = (more) => void this.tell({ number, ...more }).catch(() => {});
    if (what === "plan") {
      const { done, ...result } = await this.plans.run({ work, steps }, (step) => send({ step }));
      await this.tell({ number, result, mine: this.mine() });
    } else if (what === "test") {
      // Only a plain file name in Mikuda's own folder, as photo.place checks.
      const plain = (name) => (typeof name === "string" && /^[\w-]{1,60}\.(jpg|png)$/.test(name) ? name : null);
      const { good, why, stopped, untried, banner } = await selfTest(this.plans, work, (step) => send({ step: { do: step.do } }), plain(person), plain(logo));
      await this.tell({ number, result: { good, why, stopped, untried, banner }, mine: this.mine() });
    }
  }
}

module.exports = { Session };
