// The line to the Mikuda on this computer. The plugin calls; Mikuda listens
// on an address that no other computer can reach. The first time the person
// types Mikuda's code here; after that a secret does it.

const { SPEAKS, VERSION, commandsInWords } = require("./about.js");

const ADDRESS = "ws://127.0.0.1:47613";
const AGAIN = 4000;

const WHY = {
  code: "That code is wrong or too old. Press Connect in Mikuda for a new one.",
  secret: "Mikuda does not know this plugin any more. Press Connect in Mikuda and type the new code.",
  version: "Mikuda and this plugin do not fit together. Update the older one.",
  taken: "Another Photoshop is connected already.",
  save: "Mikuda could not save the connection. Try again.",
};

class Line {
  // `keep` holds the secret: {get, set, remove}. `makePlans` makes a fresh
  // runner for each connection, as Mikuda counts its work from 1 again.
  constructor({ Socket, keep, makePlans, selfTest, photoshop, changed = () => {}, later = setTimeout }) {
    Object.assign(this, { Socket, keep, makePlans, selfTest, photoshop, changed, later });
    this.state = "off";
    this.why = "";
    this.socket = null;
    this.plans = null;
    this.waiting = false;
  }

  tell(state, why = "") {
    this.state = state;
    this.why = why;
    this.changed(state, why);
  }

  async start() {
    const secret = await this.keep.get();
    if (secret) this.open({ secret });
    else this.tell("code");
  }

  pair(code) {
    const plain = String(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (plain.length !== 8) return this.tell("code", "The code has 8 letters and numbers.");
    this.hangUp();
    return this.open({ code: plain });
  }

  hangUp() {
    const { socket } = this;
    this.socket = null;
    if (this.plans) this.plans.stop(Number.MAX_SAFE_INTEGER);
    this.plans = null;
    if (socket) socket.close();
  }

  open(proof) {
    const socket = new this.Socket(ADDRESS);
    this.socket = socket;
    let welcome = false;
    let refused = false;
    this.tell("looking");
    const mine = () => this.socket === socket;
    socket.onopen = () => mine() && socket.send(JSON.stringify({ hello: VERSION, speaks: SPEAKS, ...proof }));
    socket.onmessage = async ({ data }) => {
      if (!mine()) return;
      let said;
      try {
        said = JSON.parse(data);
      } catch {
        return;
      }
      if (welcome) return this.heard(said, socket);
      if (said.no) {
        refused = true;
        if (said.no === "secret") await this.keep.remove();
        this.hangUp();
        this.tell(said.no === "secret" || said.no === "code" ? "code" : "off", WHY[said.no] || "Mikuda said no.");
      } else if (said.welcome === true) {
        welcome = true;
        this.plans = this.makePlans();
        if (typeof said.secret === "string") await this.keep.set(said.secret);
        socket.send(JSON.stringify({ about: { version: VERSION, photoshop: this.photoshop, commands: commandsInWords() } }));
        this.tell("connected");
      }
    };
    socket.onerror = () => {};
    socket.onclose = () => {
      if (!mine() || refused) return;
      this.hangUp();
      // A code is tried once; a known Mikuda is looked for again and again.
      if (proof.code && !welcome) return this.tell("code", "Mikuda does not answer. Is it open, with Connect pressed?");
      this.tell("looking", "Mikuda is not open.");
      if (this.waiting) return;
      this.waiting = true;
      this.later(() => {
        this.waiting = false;
        if (!this.socket) this.start();
      }, AGAIN);
    };
  }

  // Only these four. Nothing here can run anything but a checked plan.
  async heard(said, socket) {
    const { plans } = this;
    const { number, work } = said;
    const send = (what) => this.socket === socket && socket.send(JSON.stringify({ number, ...what }));
    if (said.do === "stop") return plans.stop(work);
    if (said.do === "plan") {
      const result = await plans.run({ work, steps: said.steps }, (step) => send({ step }));
      return send({ result: { ...result, done: undefined } });
    }
    if (said.do === "test") {
      const result = await this.selfTest(plans, work, (step) => send({ step: { do: step.do } }));
      return send({ result: { good: result.good, why: result.why, stopped: result.stopped, untried: result.untried } });
    }
    if (said.do === "forget") {
      await this.keep.remove();
      this.hangUp();
      return this.tell("code", "Disconnected in Mikuda.");
    }
    return undefined;
  }
}

module.exports = { Line, ADDRESS };
