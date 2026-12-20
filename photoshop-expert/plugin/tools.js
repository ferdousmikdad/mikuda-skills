// The small steps the commands are made of, on the real Photoshop.

const { Refused } = require("./check.js");
const w = require("./words.js");

const busy = "Photoshop is busy: close the open box or finish typing, then try again";

class Tools {
  // `ps` is Photoshop, `files` is Mikuda's own folder.
  constructor(ps, files) {
    this.ps = ps;
    this.files = files;
    // Only documents Mikuda made or copied, with the names given by "as".
    this.mine = new Map();
    this.now = null;
  }

  doc() {
    const doc = [...this.ps.app.documents].find((each) => each.id === this.now);
    if (!doc || !this.mine.has(this.now)) throw new Refused("no document of Mikuda's is open: use document.new or document.open_copy first");
    return doc;
  }

  async front() {
    const doc = this.doc();
    const active = this.ps.app.activeDocument;
    if (!active || active.id !== doc.id) this.ps.app.activeDocument = doc;
    return doc;
  }

  take(doc) {
    this.mine.set(doc.id, new Map());
    this.now = doc.id;
    return doc;
  }

  async newDocument(name, width, height) {
    const doc = await this.ps.app.documents.add({
      name, width, height, resolution: 72, mode: "RGBColorMode", fill: "transparent",
    });
    return this.take(doc);
  }

  async copyFront(name) {
    const front = this.ps.app.activeDocument;
    if (!front) throw new Refused("no document is open in Photoshop");
    return this.take(await front.duplicate(name));
  }

  find(test, layers = this.doc().layers) {
    for (const each of layers) {
      if (test(each)) return each;
      const inside = each.layers && this.find(test, each.layers);
      if (inside) return inside;
    }
    return null;
  }

  layer(which) {
    const id = typeof which === "number" ? which : this.mine.get(this.doc().id).get(which);
    const it = id !== undefined && this.find((each) => each.id === id);
    if (!it) throw new Refused(`there is no layer ${JSON.stringify(which)}`);
    return it;
  }

  name(as, id) {
    this.mine.get(this.doc().id).set(as, id);
  }

  where(it) {
    const b = it.boundsNoEffects || it.bounds;
    return { x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top };
  }

  told(it) {
    const round = ([key, value]) => [key, Math.round(value * 10) / 10];
    return { id: it.id, name: it.name, ...Object.fromEntries(Object.entries(this.where(it)).map(round)) };
  }

  made(it, name) {
    it.name = name;
    return this.told(it);
  }

  async play(words) {
    const [answer] = await this.ps.action.batchPlay([{ ...words, _options: { dialogOptions: "dontDisplay" } }], {});
    if (answer && answer._obj === "error") throw new Error(answer.message || `Photoshop refused ${words._obj}`);
    return answer || {};
  }

  // Make something, and put it in front of everything.
  async make(words) {
    const doc = await this.front();
    const before = new Set();
    this.find((each) => void before.add(each.id));
    await this.play(words);
    const it = this.find((each) => !before.has(each.id));
    if (!it) throw new Error("Photoshop made nothing");
    if (doc.layers[0].id !== it.id) await this.put(it, doc.layers[0], true);
    await this.free(it);
    return it;
  }

  // Photoshop clips a new layer when the one below it is clipped.
  async free(it) {
    if (!it.isClippingMask) return;
    await this.select(it);
    await this.play({ _obj: "ungroup", _target: w.byId(it.id) });
    if (it.isClippingMask) throw new Error("Photoshop did not let the new layer stand on its own");
  }

  // Do something to one layer while nothing else can be seen.
  async alone(it, work) {
    const holds = (each) => each.id === it.id || (each.layers || []).some(holds);
    const hidden = [];
    const hide = (list) => {
      for (const each of list) {
        if (!holds(each)) { if (each.visible) hidden.push(each); } else if (each.id !== it.id) hide(each.layers);
      }
    };
    hide(this.doc().layers);
    try {
      for (const each of hidden) each.visible = false;
      return await work();
    } finally {
      for (const each of hidden) each.visible = true;
    }
  }

  async select(it) {
    await this.front();
    await this.play({ _obj: "select", _target: w.byId(it.id), makeVisible: false });
  }

  // The layers beside this one, front to back.
  beside(it) {
    const look = (list) => {
      if (list.some((each) => each.id === it.id)) return [...list];
      for (const each of list) {
        const inside = each.layers && look(each.layers);
        if (inside) return inside;
      }
      return null;
    };
    return look(this.doc().layers);
  }

  // The layers clipped to this one, back to front.
  riders(it) {
    const list = this.beside(it);
    const found = [];
    if (it.isClippingMask) return found;
    for (let at = list.findIndex((each) => each.id === it.id) - 1; at >= 0 && list[at].isClippingMask; at -= 1) found.push(list[at]);
    return found;
  }

  // Photoshop lets clipped layers go when the one below is copied or moved.
  // This puts them back, in the same order.
  async keep(it, riders) {
    const { PLACEBEFORE } = this.ps.constants.ElementPlacement;
    let below = it;
    for (const rider of riders) {
      const list = this.beside(below);
      const at = list.findIndex((each) => each.id === below.id);
      if (at < 1 || list[at - 1].id !== rider.id) await rider.move(below, PLACEBEFORE);
      await this.hold(rider);
      below = rider;
    }
  }

  async hold(it) {
    if (it.isClippingMask) return;
    await this.select(it);
    await this.play({ _obj: "groupEvent", _target: w.byId(it.id) });
    if (!it.isClippingMask) throw new Error("Photoshop did not clip the layer");
  }

  // Never between a layer and what is clipped to it.
  async put(it, other, above) {
    const to = this.ps.constants.ElementPlacement;
    const riders = this.riders(it);
    const others = above ? this.riders(other).filter((each) => each.id !== it.id) : [];
    if (above) await it.move(others.length ? others[others.length - 1] : other, to.PLACEBEFORE);
    else await it.move(other, to.PLACEAFTER);
    await this.keep(it, riders);
    await this.keep(other, others);
  }

  async copy(it) {
    const riders = this.riders(it);
    const top = riders.length ? riders[riders.length - 1] : it;
    const made = await it.duplicate(top, this.ps.constants.ElementPlacement.PLACEBEFORE);
    await this.keep(it, riders);
    return made;
  }

  async group(layers, name) {
    const doc = await this.front();
    const sets = layers.map((each) => [each, this.riders(each)]);
    const all = new Map(sets.flatMap(([each, riders]) => [each, ...riders]).map((each) => [each.id, each]));
    const made = await doc.createLayerGroup({ name, fromLayers: [...all.values()] });
    for (const [each, riders] of sets) await this.keep(each, riders);
    return made;
  }

  async clip(it, below) {
    if (it.id === below.id) throw new Refused("a layer cannot be clipped to itself");
    const riders = this.riders(below).filter((each) => each.id !== it.id);
    await it.move(below, this.ps.constants.ElementPlacement.PLACEBEFORE);
    await this.hold(it);
    await this.keep(below, [it, ...riders]);
  }

  async transform(it, wide, tall, turn, dx, dy) {
    await this.select(it);
    await this.play({
      _obj: "transform", _target: w.byId(it.id),
      freeTransformCenterState: w.pick("quadCenterState", "QCSAverage"),
      offset: { _obj: "offset", horizontal: w.px(dx), vertical: w.px(dy) },
      width: w.percent(wide), height: w.percent(tall), angle: w.degrees(turn),
      interpolation: w.pick("interpolationType", "bicubicAutomatic"),
    });
  }

  turn(it, wide, turn, tall = wide) {
    return this.transform(it, wide, tall, turn, 0, 0);
  }

  async shift(it, dx, dy) {
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
    await this.transform(it, 100, 100, 0, dx, dy);
  }

  async centre(it, x, y) {
    const now = this.where(it);
    await this.shift(it, x - now.x - now.w / 2, y - now.y - now.h / 2);
  }

  selection() {
    const b = this.doc().selection.bounds;
    return b && b.right > b.left ? b : null;
  }

  async maskFromSelection() {
    await this.play({
      _obj: "make", new: { _class: "channel" }, at: { _ref: "channel", _enum: "channel", _value: "mask" },
      using: w.pick("userMaskEnabled", "revealSelection"),
    });
  }

  // A Smart Object has another number, so names follow it.
  async smart(it) {
    if (it.kind === this.ps.constants.LayerKind.SMARTOBJECT) return it;
    const { id: old, name } = it;
    const riders = this.riders(it);
    await this.select(it);
    await this.play({ _obj: "newPlacedLayer" });
    const made = this.doc().activeLayers[0];
    made.name = name;
    const names = this.mine.get(this.doc().id);
    for (const [as, id] of names) if (id === old) names.set(as, made.id);
    await this.keep(made, riders);
    return made;
  }

  mode(name) {
    return this.ps.constants.BlendMode[name.toUpperCase()];
  }

  fonts() {
    return [...this.ps.app.fonts];
  }

  needFont(font) {
    const all = this.fonts();
    if (all.some((each) => each.postScriptName === font)) return;
    const family = font.split("-")[0].toLowerCase();
    const near = all.filter((each) => each.postScriptName.toLowerCase().startsWith(family)).slice(0, 5);
    throw new Refused(`the font ${font} is not here. ${near.length ? `Near: ${near.map((each) => each.postScriptName).join(", ")}` : "Use fonts.list"}`);
  }

  async placeFile(name) {
    const token = await this.files.token(name);
    return this.make({ _obj: "placeEvent", null: { _path: token, _kind: "local" }, linked: false });
  }

  async save(name, kind, quality) {
    const doc = await this.front();
    const entry = await this.files.create(name);
    if (kind === "psd") await doc.saveAs.psd(entry, { embedColorProfile: true }, true);
    else if (kind === "png") await doc.saveAs.png(entry, {}, true);
    else await doc.saveAs.jpg(entry, { quality }, true);
    return { file: entry.name };
  }

  async picture(width) {
    const doc = this.doc();
    const { imaging } = this.ps;
    const got = await imaging.getPixels({
      documentID: doc.id, targetSize: { width: Math.round(Math.min(width, doc.width)) }, applyAlpha: true, componentSize: 8,
    });
    try {
      const jpeg = await imaging.encodeImageData({ imageData: got.imageData, base64: true });
      return { width: got.imageData.width, height: got.imageData.height, jpeg };
    } finally {
      got.imageData.dispose();
    }
  }
}

module.exports = { Tools, busy };
