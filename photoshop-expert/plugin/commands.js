// Everything the plugin can do. A command has its allowed values and what it
// runs. There is no command for free code, and there must never be one.

const { Refused, num, text, yes, one, color, layer, file, list, must, group } = require("./check.js");
const w = require("./words.js");
const light = require("./light.js");

const BIG = 30000;
const place = () => num(-BIG, BIG);
const size = () => num(1, BIG);
const angle = (fallback) => num(-360, 360, fallback);
const blend = () => group({
  colors: must(list(color(), 2, 8)),
  opacity: list(num(0, 100), 2, 8),
  angle: angle(90),
  kind: one(["linear", "radial"], "linear"),
});
const paint = { fill: color(), gradient: blend() };
const border = () => group({ color: must(color()), width: must(num(0.5, 200)) });
const shadow = () => group({
  color: color("#000000"), opacity: num(0, 100, 35), angle: angle(120), distance: num(0, 5000, 10),
  spread: num(0, 100, 0), blur: num(0, 250, 20),
});
const shine = () => group({
  color: must(color()), opacity: num(0, 100, 60), spread: num(0, 100, 0), size: num(0, 250, 30),
});

// Colour balance: below 0 is cyan, magenta, yellow; above 0 is red, green, blue.
const tint = () => group({ red: num(-100, 100, 0), green: num(-100, 100, 0), blue: num(-100, 100, 0) });

// Which part of a thing x is, by its align.
const PART = { left: 0, center: 0.5, right: 1 };

const onePaint = (v, needed) => {
  if (v.fill && v.gradient) throw new Refused("give fill or gradient, not both");
  if (needed && !v.fill && !v.gradient) throw new Refused("give fill or gradient");
};

// The photos that look lit by another lamp than the rest of the design.
const OFF = 0.2;
const ofOther = async (t) => {
  const found = [];
  for (const it of t.photos()) {
    const seen = await t.measure(it);
    const on = seen && seen.masked && seen.part > 0.05 && light.lightOn(seen.its);
    if (!on) continue;
    const off = light.offBy(on, light.mean(seen.whole));
    if (Math.abs(off) > OFF) found.push(`${it.name} (layer ${it.id}) looks too ${off > 0 ? "warm" : "cold"} for this design: use photo.match`);
  }
  return found;
};

const spotOf = (t, v) => {
  if (v.center_in !== undefined) {
    const around = t.where(t.layer(v.center_in));
    return { middle: { x: around.x + around.w / 2, y: around.y + around.h / 2 } };
  }
  if (v.x === undefined || v.y === undefined) throw new Refused("give x and y, or center_in");
  return { x: v.x, y: v.y };
};

const shapeCommand = (outline) => async (t, v) => {
  onePaint(v, !v.line);
  const line = v.line && w.lineStyle({ ...v.line, inside: true });
  const body = v.fill || v.gradient ? v : { fill: "#FFFFFF" };
  if (line && !v.fill && !v.gradient) line.fillEnabled = false;
  return t.made(await t.make(w.makeShape(outline(v), body, line)), v.name);
};

const COMMANDS = {
  "document.read": {
    about: "The size and every layer of Mikuda's document, front to back",
    values: {},
    run: async (t) => {
      const doc = t.doc();
      const tell = (item) => ({
        id: item.id, name: item.name, kind: String(item.kind), shown: item.visible, clipped: item.isClippingMask, ...t.where(item),
        ...(item.layers ? { layers: item.layers.map(tell) } : {}),
      });
      return { id: doc.id, width: doc.width, height: doc.height, layers: doc.layers.map(tell) };
    },
  },
  "document.picture": {
    about: "A JPEG of the document, to look at. It also names photos whose colour does not fit",
    values: { width: num(64, 2048, 1024) },
    run: async (t, v) => {
      const wrong = await ofOther(t);
      return { ...(await t.picture(v.width)), ...(wrong.length ? { wrong } : {}) };
    },
  },
  "fonts.list": {
    about: "Fonts on this computer whose name has these letters",
    values: { like: text(60), most: num(1, 200, 60) },
    run: async (t, v) => {
      const like = (v.like || "").toLowerCase();
      const all = t.fonts().filter((font) => `${font.name} ${font.postScriptName}`.toLowerCase().includes(like));
      return { found: all.length, fonts: all.slice(0, v.most).map((font) => ({ font: font.postScriptName, name: font.name })) };
    },
  },
  "document.new": {
    about: "A new document with a background",
    values: { width: must(num(16, 12000)), height: must(num(16, 12000)), name: text(80, "Mikuda"), ...paint },
    run: async (t, v) => {
      onePaint(v);
      await t.newDocument(v.name, v.width, v.height);
      const first = t.doc().layers[0].id;
      const ground = await t.make(w.makeShape(null, v.gradient ? v : { fill: v.fill || "#FFFFFF" }));
      // Photoshop mostly puts the background in place of the empty layer.
      const left = t.find((each) => each.id === first);
      if (left && left.id !== ground.id) await left.delete();
      const made = t.made(ground, "Background");
      return { ...made, document: t.doc().id };
    },
  },
  "document.open_copy": {
    about: "A copy of the document the user has in front. Their own stays as it is",
    values: { name: text(80, "Mikuda copy") },
    run: async (t, v) => ({ document: (await t.copyFront(v.name)).id }),
  },
  "document.save_copy": {
    about: "Save a layered PSD in Mikuda's folder",
    values: { file: must(file(["psd"])) },
    run: (t, v) => t.save(v.file, "psd"),
  },
  "document.export": {
    about: "Save a flat PNG or JPG in Mikuda's folder",
    values: { file: must(file(["png", "jpg"])), quality: num(1, 12, 11) },
    run: (t, v) => t.save(v.file, v.file.split(".").pop().toLowerCase(), Math.round(v.quality)),
  },

  "shape.box": {
    about: "A rectangle, with round corners if wanted",
    values: { x: must(place()), y: must(place()), w: must(size()), h: must(size()), round: num(0, BIG, 0), ...paint, line: border(), name: text(80, "Box") },
    run: shapeCommand((v) => w.box(v, Math.min(v.round, v.w / 2, v.h / 2))),
  },
  "shape.ellipse": {
    about: "A circle or an ellipse in this box",
    values: { x: must(place()), y: must(place()), w: must(size()), h: must(size()), ...paint, line: border(), name: text(80, "Ellipse") },
    run: shapeCommand((v) => w.ellipse(v)),
  },
  "shape.line": {
    about: "A line through points: straight or curved, dashed, with an arrow",
    values: {
      points: must(list(group({ x: must(place()), y: must(place()) }), 2, 40)), curved: yes(false), color: must(color()),
      width: num(0.5, 400, 2), dash: list(num(0.5, 500), 2, 2), arrow: yes(false), name: text(80, "Line"),
    },
    run: async (t, v) => {
      const points = v.curved ? w.smooth(v.points) : v.points;
      const style = w.lineStyle({ color: v.color, width: v.width, dash: v.dash });
      const line = await t.make(w.makeShape(w.path(points, false), { fill: v.color }, style));
      if (!v.arrow) return t.made(line, v.name);
      const head = await t.make(w.makeShape(w.path(w.arrowHead(points, v.width * 2 + 6), true), { fill: v.color }));
      head.name = "Arrow";
      line.name = "Line";
      return t.made(await t.group([line, head], v.name), v.name);
    },
  },
  "shape.ribbon": {
    about: "A wide band along a curve, with a thick edge and soft shade. Each point may have its own width",
    values: {
      points: must(list(group({ x: must(place()), y: must(place()), width: num(4, 2000) }), 2, 24)), width: num(4, 2000, 200),
      color: must(color()), side: must(color()), thick: num(0, 200, 16), shade: num(0, 100, 45), name: text(80, "Ribbon"),
    },
    run: async (t, v) => {
      const points = v.points.map((each) => ({ ...each, width: each.width || v.width }));
      const shape = (dots, fill) => t.make(w.makeShape(w.path(dots, true), { fill }));
      const all = [];
      if (v.thick) {
        const edge = await shape(light.band(points).map(({ x, y }) => ({ x: x + v.thick * 0.45, y: y + v.thick })), v.side);
        t.made(edge, `${v.name} edge`);
        all.push(edge);
      }
      const face = await shape(light.band(points), v.color);
      t.made(face, `${v.name} face`);
      all.push(face);
      if (v.shade) {
        let dark = await shape(light.band(points, 0.55, 1.3), v.side);
        t.made(dark, `${v.name} shade`);
        dark = await t.smart(dark);
        await t.select(dark);
        await t.play({ _obj: "gaussianBlur", radius: w.px(Math.max(1, v.width * 0.11)) });
        dark.opacity = v.shade;
        dark.blendMode = t.mode(w.MODES.multiply);
        await t.clip(dark, face);
      }
      return t.made(await t.group(all.reverse(), v.name), v.name);
    },
  },
  "texture.add": {
    about: "Dots over all that is below, so a ground is not flat: wall, paper or grain",
    values: { kind: one(["wall", "paper", "grain"], "wall"), strength: num(1, 100, 50), mode: one(Object.keys(w.MODES), "soft_light"), name: text(80, "Texture") },
    run: async (t, v) => {
      const { width, height } = t.doc();
      if (width * height > 40e6) throw new Refused("the document is too large for a texture");
      const it = await t.dots({ dots: light.texture(v.kind, width, height, v.strength), width, height });
      it.blendMode = t.mode(w.MODES[v.mode]);
      return t.made(it, v.name);
    },
  },
  "text.add": {
    about: "Text that stays editable. x is its left, middle or right, by align. fit_w finds the size for a width",
    values: {
      text: must(text(2000)), font: must(text(120)), size: num(1, 5000), fit_w: size(), fill: color("#000000"),
      align: one(["left", "center", "right"], "left"), tracking: num(-500, 2000, 0), leading: num(0.5, 4, 1.2),
      x: place(), y: place(), center_in: layer(), name: text(80),
    },
    run: async (t, v) => {
      if ((v.size === undefined) === (v.fit_w === undefined)) throw new Refused("give size or fit_w, one of them");
      t.needFont(v.font);
      const to = spotOf(t, v);
      const points = (pixels) => (pixels * 72) / t.doc().resolution;
      let pixels = v.size || 100;
      let made = await t.make(w.makeText(v, points(pixels)));
      if (v.fit_w) {
        const wide = t.where(made).w;
        if (!wide) throw new Refused("this text shows nothing, so it cannot be fitted");
        pixels = Math.min(5000, Math.max(1, (pixels * v.fit_w) / wide));
        await made.delete();
        made = await t.make(w.makeText(v, points(pixels)));
      }
      const now = t.where(made);
      if (!now.w) throw new Error("the text shows nothing: the font may not have these letters");
      const part = PART[v.align];
      const x = to.middle ? to.middle.x - now.w / 2 : to.x - now.w * part;
      const y = to.middle ? to.middle.y - now.h / 2 : to.y;
      await t.shift(made, x - now.x, y - now.y);
      return { ...t.made(made, v.name || v.text.slice(0, 60)), size: Math.round(pixels * 10) / 10 };
    },
  },
  "text.change": {
    about: "Other words in a text layer, with the same look",
    values: { layer: must(layer()), text: must(text(2000)) },
    run: async (t, v) => {
      const it = t.layer(v.layer);
      if (!it.textItem) throw new Refused("that layer is not text");
      it.textItem.contents = v.text.replace(/\r\n|\n/g, "\r");
      return t.told(it);
    },
  },
  "photo.place": {
    about: "A photo from Mikuda's folder. contain shows it all, cover fills the box",
    values: {
      file: must(file(["jpg", "jpeg", "png", "psd"])), x: must(place()), y: must(place()), w: must(size()), h: must(size()),
      fit: one(["contain", "cover"], "contain"), name: text(80, "Photo"),
    },
    run: async (t, v) => {
      const it = await t.placeFile(v.file);
      const now = t.where(it);
      if (!now.w || !now.h) throw new Error("the photo came in empty");
      const scale = Math[v.fit === "cover" ? "max" : "min"](v.w / now.w, v.h / now.h);
      await t.turn(it, scale * 100, 0);
      await t.centre(it, v.x + v.w / 2, v.y + v.h / 2);
      return t.made(it, v.name);
    },
  },

  "layer.move": {
    about: "Place, size and turn a layer. w or h alone keeps its form. x is its left, middle or right, by align. bottom is where its feet stand",
    values: {
      layer: must(layer()), x: place(), y: place(), bottom: place(), align: one(["left", "center", "right"], "left"),
      w: size(), h: size(), turn: angle(0), center_in: layer(),
    },
    run: async (t, v) => {
      if (v.y !== undefined && v.bottom !== undefined) throw new Refused("give y or bottom, not both");
      if (v.center_in !== undefined && [v.x, v.y, v.bottom].some((each) => each !== undefined)) throw new Refused("give center_in or a place, not both");
      const it = t.layer(v.layer);
      const before = t.where(it);
      if (!before.w || !before.h) throw new Refused("that layer is empty");
      const wide = v.w ? v.w / before.w : v.h ? v.h / before.h : 1;
      const tall = v.h ? v.h / before.h : wide;
      if (wide !== 1 || tall !== 1 || v.turn) await t.turn(it, wide * 100, v.turn, tall * 100);
      const now = t.where(it);
      const to = v.center_in !== undefined ? spotOf(t, v).middle : null;
      const x = to ? to.x - now.w / 2 : v.x === undefined ? now.x : v.x - now.w * PART[v.align];
      const y = to ? to.y - now.h / 2 : v.bottom !== undefined ? v.bottom - now.h : v.y === undefined ? now.y : v.y;
      await t.shift(it, x - now.x, y - now.y);
      return t.told(it);
    },
  },
  "layer.order": {
    about: "Put a layer just above or just below another",
    values: { layer: must(layer()), above: layer(), below: layer() },
    run: async (t, v) => {
      if ((v.above === undefined) === (v.below === undefined)) throw new Refused("give above or below, one of them");
      const it = t.layer(v.layer);
      const other = t.layer(v.above === undefined ? v.below : v.above);
      if (it.id === other.id) throw new Refused("a layer cannot go above or below itself");
      await t.put(it, other, v.above !== undefined);
      return t.told(it);
    },
  },
  "layer.group": {
    about: "Put layers together in a named group",
    values: { layers: must(list(layer(), 1, 100)), name: must(text(80)) },
    run: async (t, v) => t.made(await t.group(v.layers.map((each) => t.layer(each)), v.name), v.name),
  },
  "layer.copy": {
    about: "A copy of a layer, moved a little if wanted",
    values: { layer: must(layer()), dx: num(-BIG, BIG, 0), dy: num(-BIG, BIG, 0), name: text(80) },
    run: async (t, v) => {
      const from = t.layer(v.layer);
      const it = await t.copy(from);
      await t.shift(it, v.dx, v.dy);
      return t.made(it, v.name || `${from.name} copy`);
    },
  },
  "layer.delete": {
    about: "Take a layer out of Mikuda's document",
    values: { layer: must(layer()) },
    run: async (t, v) => {
      const it = t.layer(v.layer);
      const id = it.id;
      await it.delete();
      return { deleted: id };
    },
  },

  "photo.cutout": {
    about: "Hide everything but the main thing in a photo, with a mask. how plain: for a thing on a ground of one colour. like is how near to that colour",
    values: { layer: must(layer()), how: one(["subject", "plain"], "subject"), like: num(1, 120, 30) },
    run: async (t, v) => {
      const it = t.layer(v.layer);
      await t.select(it);
      if (v.how === "plain") await t.pickPlain(it, v.like);
      // What lies behind a photo would confuse Photoshop about its main thing.
      else await t.alone(it, () => t.play({ _obj: "autoCutout", sampleAllLayers: false }));
      if (!t.selection()) throw new Error("Photoshop found no main thing in this photo");
      await t.maskFromSelection();
      return t.told(it);
    },
  },
  "photo.match": {
    about: "Measure the light on a photo and balance its colours to the design, so it looks shot there. One adjustment layer",
    values: { layer: must(layer()), strength: num(1, 100, 85), name: text(80, "Match light") },
    run: async (t, v) => {
      const it = t.layer(v.layer);
      const seen = await t.measure(it);
      const on = seen && light.lightOn(seen.its);
      if (!on) throw new Refused("there is too little of that photo to measure");
      const ground = light.mean(seen.whole);
      const made = await t.make({
        _obj: "make", _target: [{ _ref: "adjustmentLayer" }],
        using: { _obj: "adjustmentLayer", type: w.threeCurves(light.matchCurves(on, ground, v.strength)) },
      });
      await t.clip(made, it);
      const after = await t.measure(it);
      const tell = (its) => Math.round(light.offBy(light.lightOn(its) || on, ground) * 100);
      return { ...t.made(made, v.name), too_warm_before: tell(seen.its), too_warm_after: tell(after.its) };
    },
  },
  "photo.edges": {
    about: "Clean the edge of a cut-out photo, so no light or dark line of its old ground shows: pull the mask in, soften it, and tint the edge with the colour of the design around it. After photo.cutout. A later style.set takes the tint away, so do this last",
    values: { layer: must(layer()), shrink: num(0, 20, 1), soft: num(0, 20, 1), blend: num(0, 100, 40) },
    run: async (t, v) => {
      const it = t.layer(v.layer);
      await t.select(it);
      const mask = { _ref: "channel", _enum: "channel", _value: "mask" };
      try {
        await t.play({ _obj: "set", _target: [{ _ref: "channel", _property: "selection" }], to: mask });
      } catch {
        throw new Refused("that layer has no cutout: use photo.cutout first");
      }
      if (!t.selection()) throw new Refused("that layer has no cutout: use photo.cutout first");
      if (v.shrink) await t.play({ _obj: "contract", by: w.px(v.shrink), selectionModifyEffectAtCanvasBounds: false });
      if (v.soft) await t.play({ _obj: "feather", radius: w.px(v.soft), selectionModifyEffectAtCanvasBounds: false });
      if (!t.selection()) throw new Refused("shrink is too much for so small a cutout");
      await t.play({ _obj: "delete", _target: [mask] });
      await t.maskFromSelection();
      if (!v.blend) return t.told(it);
      // The edge takes on the colour the design has around it.
      const seen = await t.measure(it);
      const [r, g, b] = seen ? light.mean(seen.whole) : [128, 128, 128];
      const hex = `#${[r, g, b].map((each) => Math.round(each).toString(16).padStart(2, "0")).join("")}`;
      const target = [{ _ref: "property", _property: "layerEffects" }, { _ref: "layer", _id: it.id }];
      const tint = w.effects({ inner_glow: { color: hex, opacity: v.blend, spread: 0, size: Math.max(2, v.shrink * 2 + v.soft) } });
      tint.innerGlow.mode = w.pick("blendMode", "normal");
      const there = (await t.play({ _obj: "get", _target: target })).layerEffects;
      await t.play({ _obj: "set", _target: target, to: there ? { ...there, innerGlow: tint.innerGlow } : tint });
      return { ...t.told(it), edge: hex };
    },
  },
  "effect.glass": {
    about: "A glass box: what lies behind it shows through, blurred, under a light tint with a thin bright edge and a soft shadow. Make it after everything that should show through it",
    values: {
      x: must(place()), y: must(place()), w: must(size()), h: must(size()), round: num(0, BIG, 24), blur: num(1, 250, 30),
      tint: color("#FFFFFF"), tint_opacity: num(0, 100, 12), edge: num(0, 20, 1.5), shadow: num(0, 100, 25), name: text(80, "Glass"),
    },
    run: async (t, v) => {
      const doc = await t.front();
      const shown = (list) => {
        for (const each of list) {
          if (!each.visible) continue;
          const found = each.layers ? shown(each.layers) : each;
          if (found) return found;
        }
        return null;
      };
      const top = shown(doc.layers);
      if (!top) throw new Refused("there is nothing yet to show through the glass");
      // What can be seen now, as one layer, blurred. No clipboard is used.
      await t.select(top);
      let behind = await t.make({ _obj: "mergeVisible", duplicate: true });
      behind.name = `${v.name} behind`;
      behind = await t.smart(behind);
      await t.select(behind);
      await t.play({ _obj: "gaussianBlur", radius: w.px(v.blur) });
      const round = Math.min(v.round, v.w / 2, v.h / 2);
      const base = await t.make(w.makeShape(w.box(v, round), { fill: v.tint }, null));
      base.name = `${v.name} shape`;
      if (v.shadow) {
        await t.play({
          _obj: "set", _target: [{ _ref: "property", _property: "layerEffects" }, { _ref: "layer", _id: base.id }],
          to: w.effects({ shadow: { color: "#000000", opacity: v.shadow, angle: 90, distance: Math.round(v.h / 40), spread: 0, blur: Math.min(250, Math.round(v.h / 10)) } }),
        });
      }
      await t.clip(behind, base);
      const face = await t.make(w.makeShape(w.box(v, round), { fill: v.tint }, null));
      face.name = `${v.name} tint`;
      face.fillOpacity = v.tint_opacity;
      if (v.edge) {
        await t.play({
          _obj: "set", _target: [{ _ref: "property", _property: "layerEffects" }, { _ref: "layer", _id: face.id }],
          to: w.effects({ stroke: { color: "#FFFFFF", size: Math.max(1, Math.round(v.edge)), where: "inside", opacity: 45 } }),
        });
      }
      const made = await t.group([face, base], v.name);
      return t.made(made, v.name);
    },
  },
  "layer.fit": {
    about: "Pull the 4 corners of a picture to 4 places: a screen, a poster on a wall. From top left, round with the clock. Before any mask or colour change. It becomes plain dots, and its number changes",
    values: { layer: must(layer()), corners: must(list(group({ x: must(place()), y: must(place()) }), 4, 4)) },
    run: async (t, v) => {
      if (!light.isRound(v.corners)) throw new Refused("the corners must go round the shape: top left, top right, bottom right, bottom left");
      const xs = v.corners.map((each) => each.x);
      const ys = v.corners.map((each) => each.y);
      const { width, height } = t.doc();
      if (Math.min(...xs) < -width || Math.max(...xs) > width * 2 || Math.min(...ys) < -height || Math.max(...ys) > height * 2) throw new Refused("the corners are too far outside the document");
      const it = t.layer(v.layer);
      if (it.layers) throw new Refused("that is a group, not a picture");
      return t.told(await t.corners(it, v.corners, it.name));
    },
  },
  "layer.mask": {
    about: "Show only a box, an ellipse or the shape between points of a layer, with a soft edge if wanted. Points are for things with straight sides",
    values: {
      layer: must(layer()), shape: one(["box", "ellipse"], "box"), x: place(), y: place(), w: size(), h: size(),
      points: list(group({ x: must(place()), y: must(place()) }), 3, 80), soft: num(0, 1000, 0),
    },
    run: async (t, v) => {
      const boxed = [v.x, v.y, v.w, v.h].filter((each) => each !== undefined).length;
      if (v.points ? boxed : boxed !== 4) throw new Refused("give x, y, w and h, or points");
      const it = t.layer(v.layer);
      await t.select(it);
      await t.play({
        _obj: "set", _target: [{ _ref: "channel", _property: "selection" }],
        to: v.points ? w.polygon(v.points) : { _obj: v.shape === "box" ? "rectangle" : "ellipse", ...w.rectangle(v) },
      });
      if (v.soft) await t.play({ _obj: "feather", radius: w.px(v.soft) });
      await t.maskFromSelection();
      return t.told(it);
    },
  },
  "layer.clip": {
    about: "Show a layer only inside another one, which goes just below it",
    values: { layer: must(layer()), inside: must(layer()) },
    run: async (t, v) => {
      const it = t.layer(v.layer);
      await t.clip(it, t.layer(v.inside));
      return t.told(it);
    },
  },

  "style.set": {
    about: "Stroke, shadows, glows, bevel and overlays. It replaces the styles the layer had",
    values: {
      layer: must(layer()),
      stroke: group({ color: must(color()), size: must(num(1, 250)), where: one(["outside", "inside", "center"], "outside"), opacity: num(0, 100, 100) }),
      shadow: shadow(), inner_shadow: shadow(), glow: shine(), inner_glow: shine(),
      color: group({ color: must(color()), opacity: num(0, 100, 100), mode: one(Object.keys(w.MODES), "normal") }),
      gradient: blend(),
      bevel: group({
        size: num(0, 250, 5), depth: num(1, 1000, 100), soft: num(0, 16, 0), angle: angle(120), height: num(0, 90, 30), hard: yes(false),
        light: color("#FFFFFF"), light_opacity: num(0, 100, 60), dark: color("#000000"), dark_opacity: num(0, 100, 40),
      }),
    },
    run: async (t, { layer: which, ...wanted }) => {
      if (!Object.keys(wanted).length) throw new Refused("give at least one style");
      const it = t.layer(which);
      const target = [{ _ref: "property", _property: "layerEffects" }, { _ref: "layer", _id: it.id }];
      await t.play({ _obj: "set", _target: target, to: w.effects(wanted) });
      const there = (await t.play({ _obj: "get", _target: target })).layerEffects || {};
      const missing = w.effectKeys(wanted).filter((key) => !there[key] || there[key].enabled === false);
      if (missing.length) throw new Error(`Photoshop did not take: ${missing.join(", ")}`);
      return { ...t.told(it), styles: Object.keys(wanted) };
    },
  },
  "layer.blend": {
    about: "How much a layer shows, and how it mixes with what is below",
    values: { layer: must(layer()), opacity: num(0, 100), mode: one(Object.keys(w.MODES)) },
    run: async (t, v) => {
      const it = t.layer(v.layer);
      if (v.opacity !== undefined) it.opacity = v.opacity;
      if (v.mode) it.blendMode = t.mode(w.MODES[v.mode]);
      return t.told(it);
    },
  },
  "layer.adjust": {
    about: "Change a layer's colour or light with one adjustment layer, so it can be changed back",
    values: {
      layer: must(layer()),
      hue: group({ hue: num(-180, 180, 0), saturation: num(-100, 100, 0), lightness: num(-100, 100, 0) }),
      levels: group({ black: num(0, 253, 0), white: num(2, 255, 255), gamma: num(0.1, 9.99, 1) }),
      curve: list(group({ from: must(num(0, 255)), to: must(num(0, 255)) }), 2, 14),
      balance: group({ shadows: tint(), middle: tint(), lights: tint() }),
      name: text(80, "Adjust"),
    },
    run: async (t, v) => {
      if ([v.hue, v.levels, v.curve, v.balance].filter(Boolean).length !== 1) throw new Refused("give one of hue, levels, curve or balance");
      if (v.levels && v.levels.white < v.levels.black + 2) throw new Refused("white must be above black");
      const it = t.layer(v.layer);
      const made = await t.make({
        _obj: "make", _target: [{ _ref: "adjustmentLayer" }], using: { _obj: "adjustmentLayer", type: w.adjustment(v) },
      });
      await t.clip(made, it);
      return t.made(made, v.name);
    },
  },
  "layer.blur": {
    about: "Blur a layer. It becomes a Smart Object, so the blur can be changed later. Its number changes",
    values: { layer: must(layer()), radius: must(num(0.1, 1000)), angle: angle() },
    run: async (t, v) => {
      const it = await t.smart(t.layer(v.layer));
      await t.select(it);
      await t.play(v.angle === undefined
        ? { _obj: "gaussianBlur", radius: w.px(v.radius) }
        : { _obj: "motionBlur", angle: Math.round(v.angle), distance: w.px(Math.max(1, v.radius)) });
      return t.told(it);
    },
  },
};

for (const command of Object.values(COMMANDS)) command.check = group(command.values);

module.exports = { COMMANDS };
