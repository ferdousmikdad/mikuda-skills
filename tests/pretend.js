// A pretend Photoshop: documents, layers and places, and no pixels. It
// refuses what it does not know, so a wrong word is noticed.

const LayerKind = { NORMAL: "pixel", SMARTOBJECT: "smartObject", TEXT: "text", GROUP: "group", SOLIDFILL: "solidColor" };
const ElementPlacement = { PLACEBEFORE: "before", PLACEAFTER: "after" };
const BlendMode = Object.fromEntries(
  ["NORMAL", "MULTIPLY", "SCREEN", "OVERLAY", "SOFTLIGHT", "HARDLIGHT", "DARKEN", "LIGHTEN", "COLOR", "LUMINOSITY"].map((key) => [key, key]),
);

function pretend({ fonts = ["Poppins-Bold"], onPlay = () => {}, busy = false, colours = {} } = {}) {
  let next = 1;
  const docs = [];
  const log = { played: [], history: [], saved: [], removed: [], disposed: 0 };
  const app = {
    documents: docs, activeDocument: null,
    fonts: fonts.map((each) => ({ postScriptName: each, name: each.replace("-", " ") })),
  };

  class Layer {
    constructor(doc, kind, name, at) {
      Object.assign(this, { id: next++, doc, kind, name, visible: true, opacity: 100, effects: null, isClippingMask: false, masked: false });
      this.at = at || { left: 0, top: 0, right: doc.width, bottom: doc.height };
      if (kind === LayerKind.TEXT) this.textItem = { contents: "" };
    }
    get boundsNoEffects() { return { ...this.at }; }
    home() {
      const look = (list) => (list.includes(this) ? list : list.map((each) => each.layers && look(each.layers)).find(Boolean));
      return look(this.doc.layers);
    }
    out() { const home = this.home(); home.splice(home.indexOf(this), 1); }
    async delete() { this.out(); }
    async duplicate(before = this) {
      const copy = new Layer(this.doc, this.kind, `${this.name} copy`, { ...this.at });
      const home = before.home();
      home.splice(home.indexOf(before), 0, copy);
      // As the real one does: what was clipped to the copied layer is let go.
      this.release();
      return copy;
    }
    release() {
      const list = this.home();
      for (let at = list.indexOf(this) - 1; at >= 0 && list[at].isClippingMask; at -= 1) list[at].isClippingMask = false;
    }
    async move(other, how) {
      if (!this.isClippingMask) this.release();
      this.out();
      const home = other.home();
      home.splice(home.indexOf(other) + (how === "after" ? 1 : 0), 0, this);
    }
  }

  class Doc {
    constructor(name, width, height) {
      Object.assign(this, { id: next++, name, width, height, resolution: 72, layers: [], activeLayers: [], historyStates: [{ name: "New" }], selection: { bounds: null } });
      docs.push(this);
      app.activeDocument = this;
    }
    async createLayer({ name }) {
      const it = new Layer(this, LayerKind.NORMAL, name);
      this.layers.unshift(it);
      return it;
    }
    async createLayerGroup({ name, fromLayers }) {
      const it = new Layer(this, LayerKind.GROUP, name);
      fromLayers[0].home().splice(0, 0, it);
      fromLayers.forEach((each) => each.out());
      it.layers = [...fromLayers];
      return it;
    }
    async duplicate(name) {
      const copy = new Doc(name, this.width, this.height);
      copy.layers = this.layers.map((each) => new Layer(copy, each.kind, each.name, { ...each.at }));
      return copy;
    }
    async closeWithoutSaving() {
      docs.splice(docs.indexOf(this), 1);
      app.activeDocument = docs[docs.length - 1] || null;
    }
    get saveAs() {
      const save = (kind) => async (entry, _options, asCopy) => { log.saved.push({ kind, name: entry.name, asCopy }); };
      return { psd: save("psd"), png: save("png"), jpg: save("jpg") };
    }
  }

  docs.add = async ({ name, width, height }) => {
    const doc = new Doc(name, width, height);
    doc.layers.push(new Layer(doc, LayerKind.NORMAL, "Layer 1"));
    doc.layers[0].empty = true;
    return doc;
  };

  const value = (unit) => unit._value;
  const add = (kind, name, at) => {
    const doc = app.activeDocument;
    const it = new Layer(doc, kind, name, at);
    const active = doc.activeLayers[0];
    const home = active && active.home() ? active.home() : doc.layers;
    const spot = active ? Math.max(0, home.indexOf(active)) : 0;
    // As the real one does: what is made on top of a clipped layer is clipped too.
    it.isClippingMask = Boolean(home[spot] && home[spot].isClippingMask);
    home.splice(spot, 0, it);
    doc.activeLayers = [it];
    // As the real one does: an empty layer is used up.
    doc.layers.filter((each) => each.empty).forEach((each) => each.out());
    return it;
  };
  const byId = (target) => {
    const id = target.find((each) => each._id)._id;
    const look = (list) => { for (const each of list) { if (each.id === id) return each; const inside = each.layers && look(each.layers); if (inside) return inside; } return null; };
    return look(app.activeDocument.layers);
  };
  const box = (shape) => ({ left: value(shape.left), top: value(shape.top), right: value(shape.right), bottom: value(shape.bottom) });

  const does = {
    make(d) {
      if (d.new) { app.activeDocument.activeLayers[0].masked = true; app.activeDocument.selection.bounds = null; return; }
      const made = d.using;
      if (made._obj === "contentLayer") {
        let at;
        if (made.shape && made.shape._obj === "pathClass") {
          const points = made.shape.pathComponents[0].subpathListKey[0].points.map((each) => each.anchor);
          const xs = points.map((each) => value(each.horizontal));
          const ys = points.map((each) => value(each.vertical));
          at = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
        } else if (made.shape) at = box(made.shape);
        add(LayerKind.SOLIDFILL, "Shape", at);
      } else if (made._obj === "textLayer") {
        const { size } = made.textStyleRange[0].textStyle;
        const wide = made.textKey.length * value(size) * 0.6;
        add(LayerKind.TEXT, "Text", { left: 0, top: -value(size), right: wide, bottom: 0 }).textItem.contents = made.textKey;
      } else if (made._obj === "adjustmentLayer") add("adjustment", "Adjustment");
      else throw new Error(`pretend: cannot make ${made._obj}`);
    },
    set(d) {
      if (d.to._obj === "layerEffects") byId(d._target).effects = d.to;
      else if (d.to._ref === "channel") {
        const it = app.activeDocument.activeLayers[0];
        if (!it.masked) throw new Error("pretend: no mask");
        app.activeDocument.selection.bounds = { ...it.at };
      }
      else if (d.to._obj === "paint") app.activeDocument.selection.bounds = { left: 0, top: 0, right: 90, bottom: 90 };
      else if (d.to._obj === "polygon") {
        const xs = d.to.points.map((each) => value(each.horizontal));
        const ys = d.to.points.map((each) => value(each.vertical));
        app.activeDocument.selection.bounds = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
      } else app.activeDocument.selection.bounds = box(d.to);
    },
    get: (d) => ({ layerEffects: byId(d._target).effects }),
    select(d) { app.activeDocument.activeLayers = [byId(d._target)]; },
    transform(d) {
      const it = byId(d._target);
      if (d.quadrilateral) {
        const all = d.quadrilateral.map(value);
        const [xs, ys] = [0, 1].map((odd) => all.filter((_, at) => at % 2 === odd));
        it.at = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
        return;
      }
      const { left, top, right, bottom } = it.at;
      const [x, y] = [(left + right) / 2 + value(d.offset.horizontal), (top + bottom) / 2 + value(d.offset.vertical)];
      const [wide, tall] = [((right - left) * value(d.width)) / 200, ((bottom - top) * value(d.height)) / 200];
      it.at = { left: x - wide, right: x + wide, top: y - tall, bottom: y + tall };
    },
    placeEvent: () => void add(LayerKind.SMARTOBJECT, "Placed", { left: 90, top: 25, right: 990, bottom: 1325 }),
    autoCutout: () => { app.activeDocument.selection.bounds = { left: 10, top: 10, right: 50, bottom: 50 }; },
    newPlacedLayer() {
      const old = app.activeDocument.activeLayers[0];
      const it = new Layer(old.doc, LayerKind.SMARTOBJECT, old.name, { ...old.at });
      const home = old.home();
      home.splice(home.indexOf(old), 1, it);
      app.activeDocument.activeLayers = [it];
    },
    groupEvent(d) { byId(d._target).isClippingMask = true; },
    addTo(d) { if (d.to._obj !== "paint") throw new Error("pretend: adds only spots"); },
    inverse() { app.activeDocument.selection.bounds = { left: 10, top: 10, right: 50, bottom: 50 }; },
    contract() {},
    ungroup(d) { byId(d._target).isClippingMask = false; },
    feather() {}, gaussianBlur() {}, motionBlur() {},
    mergeVisible: () => void add(LayerKind.NORMAL, "Merged"),
    delete(d) {
      if (d._target[0]._value !== "mask") throw new Error("pretend: deletes only masks");
      app.activeDocument.activeLayers[0].masked = false;
    },
  };

  const image = (dot, components) => ({
    imageData: {
      width: 10, height: 10, components, getData: async () => Uint8Array.from({ length: 100 * components }, (_, at) => dot[at % components]),
      dispose() { log.disposed += 1; },
    },
  });

  const ps = {
    app,
    constants: { LayerKind, ElementPlacement, BlendMode },
    core: {
      async executeAsModal(job) {
        if (busy) throw Object.assign(new Error("modal"), { number: 9 });
        return job({
          isCancelled: false,
          hostControl: {
            async suspendHistory({ documentID, name }) { docs.find((each) => each.id === documentID).historyStates.push({ name }); log.history.push(`hold ${documentID}`); return documentID; },
            async resumeHistory(id, keep) { log.history.push(`release ${id} ${keep}`); },
          },
        });
      },
    },
    action: {
      async batchPlay([d]) {
        log.played.push(d);
        const changed = onPlay(d, app);
        if (changed) return [changed];
        if (!does[d._obj]) throw new Error(`pretend: does not know ${d._obj}`);
        return [does[d._obj](d) || {}];
      },
    },
    imaging: {
      // Dots of one colour: `colours` says which, for a place or for all.
      getPixels: async ({ sourceBounds }) => image((sourceBounds ? colours.photo : colours.all) || [120, 120, 120], 3),
      getLayerMask: async ({ layerID }) => {
        if (!byId([{ _id: layerID }]).masked) throw new Error("no mask");
        return image([255], 1);
      },
      createImageDataFromBuffer: async (bytes, { width, height, components }) => {
        if (bytes.length !== width * height * components) throw new Error("pretend: wrong number of dots");
        return { bytes, width, height, dispose() { log.disposed += 1; } };
      },
      putPixels: async ({ layerID, imageData, targetBounds: { left, top } }) => {
        byId([{ _id: layerID }]).at = { left, top, right: left + imageData.width, bottom: top + imageData.height };
      },
      encodeImageData: async () => "cGljdHVyZQ==",
    },
  };
  const files = { token: async (name) => `token ${name}`, create: async (name) => ({ name }), remove: async (name) => { log.removed.push(name); } };
  return { ps, files, log, Doc, Layer };
}

module.exports = { pretend };
