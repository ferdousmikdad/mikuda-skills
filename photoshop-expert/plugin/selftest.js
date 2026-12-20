// Tries every command in a new document, which is closed without saving. The
// user's own documents are never touched.

const { COMMANDS } = require("./commands.js");

const plans = (font, photo = "mikuda-test.jpg", layered = "mikuda-test.psd") => [
  [
    { do: "document.new", as: "ground", width: 1080, height: 1350, name: "Mikuda test", fill: "#FAFAFD" },
    { do: "fonts.list", like: font },
    { do: "shape.ellipse", as: "ball", x: 340, y: 500, w: 400, h: 400, gradient: { colors: ["#FF8A3D", "#B3261E"], angle: 90 }, name: "Ball" },
    { do: "document.export", file: photo },
    { do: "layer.delete", layer: "ball" },
    { do: "shape.ellipse", as: "curve", x: -1368, y: 877, w: 3816, h: 3816, fill: "#3B2C8C", name: "Curve" },
    { do: "text.add", as: "title", text: "HIRING", font, fit_w: 650, fill: "#463A96", align: "center", x: 540, y: 290 },
    { do: "shape.box", as: "label", x: 280, y: 470, w: 518, h: 72, round: 8, fill: "#463A96", name: "Label" },
    { do: "text.add", as: "role", text: "DESIGNER", font, size: 46, fill: "#FFFFFF", center_in: "label" },
    { do: "text.change", layer: "role", text: "GRAPHIC DESIGNER" },
    { do: "layer.move", layer: "role", center_in: "label" },
    { do: "shape.line", as: "arrow", points: [{ x: 700, y: 760 }, { x: 800, y: 650 }, { x: 900, y: 640 }], curved: true, color: "#463A96", width: 3, dash: [9, 6], arrow: true, name: "Arrow" },
    { do: "photo.place", as: "photo", file: photo, x: 140, y: 640, w: 400, h: 500, name: "Photo" },
    { do: "photo.cutout", layer: "photo" },
    { do: "photo.match", layer: "photo" },
    { do: "layer.adjust", layer: "photo", balance: { middle: { red: -10, blue: 10 } }, name: "Balance" },
    { do: "texture.add", as: "dots", kind: "grain", strength: 20 },
    { do: "layer.order", layer: "dots", above: "ground" },
    { do: "shape.ribbon", as: "ribbon", points: [{ x: 900, y: 900 }, { x: 800, y: 1050, width: 60 }, { x: 980, y: 1250 }], width: 90, color: "#FFFFFF", side: "#463A96" },
    { do: "photo.place", as: "fitted", file: photo, x: 60, y: 1150, w: 160, h: 160, name: "Fitted" },
    { do: "layer.fit", layer: "fitted", corners: [{ x: 60, y: 1150 }, { x: 220, y: 1180 }, { x: 200, y: 1300 }, { x: 80, y: 1280 }] },
    { do: "layer.mask", layer: "fitted", points: [{ x: 60, y: 1150 }, { x: 220, y: 1180 }, { x: 80, y: 1280 }] },
    { do: "photo.place", as: "plain", file: photo, x: 820, y: 60, w: 160, h: 200, name: "Plain" },
    { do: "photo.cutout", layer: "plain", how: "plain" },
    { do: "style.set", layer: "photo", shadow: { color: "#1B1250", opacity: 60, blur: 30, distance: 14 } },
    { do: "photo.edges", layer: "photo", shrink: 1, soft: 1, blend: 40 },
    { do: "layer.adjust", as: "warm", layer: "photo", hue: { hue: 20, saturation: 10 } },
    { do: "layer.adjust", as: "light", layer: "curve", levels: { black: 0, white: 240, gamma: 1.1 } },
    { do: "layer.adjust", as: "curved", layer: "curve", curve: [{ from: 0, to: 0 }, { from: 128, to: 140 }, { from: 255, to: 255 }] },
    { do: "style.set", layer: "title",
      stroke: { color: "#FFFFFF", size: 4 }, shadow: {}, inner_shadow: { opacity: 20 }, glow: { color: "#FFF000" },
      inner_glow: { color: "#FFFFFF" }, color: { color: "#463A96", opacity: 10 }, gradient: { colors: ["#463A96", "#7B6CF0"] }, bevel: {} },
    { do: "shape.box", as: "stripe", x: 280, y: 500, w: 518, h: 20, fill: "#7B6CF0", name: "Stripe" },
    { do: "layer.clip", layer: "stripe", inside: "label" },
    { do: "shape.box", as: "spot", x: 280, y: 470, w: 60, h: 20, fill: "#FFF000", name: "Spot" },
    { do: "layer.clip", layer: "spot", inside: "label" },
    { do: "layer.copy", as: "second", layer: "label", dx: 0, dy: 700, name: "Second label" },
    { do: "layer.blend", layer: "second", opacity: 70, mode: "soft_light" },
    { do: "shape.box", as: "cut", x: 700, y: 950, w: 200, h: 200, fill: "#FFF000", name: "Cut" },
    { do: "layer.mask", layer: "cut", shape: "ellipse", x: 700, y: 950, w: 200, h: 200, soft: 4 },
    { do: "shape.box", as: "far", x: 80, y: 80, w: 120, h: 120, round: 24, fill: "#1B1250", name: "Far" },
    { do: "layer.blur", layer: "far", radius: 6 },
    { do: "layer.blur", layer: "far", radius: 12, angle: 30 },
    { do: "layer.move", layer: "far", w: 100, turn: 12, x: 140, align: "center", bottom: 200 },
    { do: "layer.order", layer: "far", above: "ground" },
    { do: "effect.glass", as: "glass", x: 600, y: 1000, w: 380, h: 220, round: 28, blur: 24, name: "Glass" },
    { do: "layer.group", as: "heading", layers: ["title", "role", "label"], name: "Title" },
    { do: "document.read" },
    { do: "document.picture", width: 700 },
    { do: "document.save_copy", file: layered },
  ],
  [{ do: "document.open_copy", as: "copy", name: "Mikuda test copy" }],
];

const chooseFont = (fonts) => {
  const names = [...fonts].map((font) => font.postScriptName);
  return ["Poppins-Bold", "Arial-BoldMT", "Helvetica-Bold"].find((each) => names.includes(each)) || names[0];
};

async function selfTest(plansRunner, work, seen = () => {}) {
  const { tools, ps } = plansRunner;
  const front = ps.app.activeDocument;
  const made = [];
  const results = [];
  const tried = new Set();
  let picture = null;
  const files = ["jpg", "psd"].map((kind) => `mikuda-test-${Date.now()}.${kind}`);
  for (const steps of plans(chooseFont(tools.fonts()), ...files)) {
    const result = await plansRunner.run({ work, steps }, (step) => {
      tried.add(step.do);
      if (step.jpeg) picture = step.jpeg;
      seen(step);
    });
    if (tools.now && !made.includes(tools.now)) made.push(tools.now);
    results.push(result);
    if (result.how === "finished" && steps[0].do === "document.new") {
      // What only a look at the whole document can tell.
      const { layers } = result.done.find((step) => step.do === "document.read");
      const inside = layers.find((each) => each.name === "Title").layers;
      const order = inside.map((each) => `${each.name}${each.clipped ? " (clipped)" : ""}`);
      const at = order.indexOf("Label");
      const held = order.slice(Math.max(0, at - 2), at).sort().join();
      if (held !== "Spot (clipped),Stripe (clipped)") result.wrong = `clipped layers were let go: ${order.join(", ")}`;
      // Making the document comes first; all the rest must be one undo.
      const states = [...ps.app.activeDocument.historyStates].map((each) => each.name);
      result.history = states;
      if (states.indexOf("Mikuda") !== states.length - 1) result.wrong = result.wrong || `one undo does not take back the plan: ${states.join(", ")}`;
      if (result.wrong) result.how = "wrong";
    }
    if (result.how !== "finished") break;
  }
  // Close only what this test made.
  await ps.core.executeAsModal(async () => {
    for (const doc of [...ps.app.documents]) {
      if (made.includes(doc.id) && tools.mine.has(doc.id)) await doc.closeWithoutSaving();
    }
    if (front && [...ps.app.documents].some((doc) => doc.id === front.id)) ps.app.activeDocument = front;
  }, { commandName: "Mikuda" });
  made.forEach((id) => tools.mine.delete(id));
  tools.now = null;
  for (const name of files) await tools.files.remove(name);
  const bad = results.find((result) => result.how !== "finished");
  const untried = Object.keys(COMMANDS).filter((name) => !tried.has(name));
  return { good: !bad && !untried.length, stopped: !!bad && bad.how === "stopped", why: bad && (bad.wrong || `step ${bad.step}: ${bad.why}`), untried, picture, results };
}

// Makes whole designs, one after the other, and closes what it made. Saved
// copies stay in Mikuda's folder.
async function tryDesigns(runner, designs, work) {
  const { tools, ps } = runner;
  const made = [];
  const results = [];
  let picture = null;
  const started = Date.now();
  for (const steps of designs) {
    const from = Date.now();
    const result = await runner.run({ work, steps }, (step) => { if (step.jpeg) picture = step.jpeg; });
    results.push({ ...result, seconds: (Date.now() - from) / 1000 });
    if (tools.now && !made.includes(tools.now)) made.push(tools.now);
    if (result.how !== "finished") break;
  }
  await ps.core.executeAsModal(async () => {
    for (const doc of [...ps.app.documents]) if (made.includes(doc.id)) await doc.closeWithoutSaving();
  }, { commandName: "Mikuda" });
  made.forEach((id) => tools.mine.delete(id));
  tools.now = null;
  const bad = results.find((result) => result.how !== "finished");
  return { good: !bad, why: bad && `step ${bad.step}: ${bad.why}`, untried: [], seconds: (Date.now() - started) / 1000, picture, results };
}

module.exports = { selfTest, tryDesigns, plans };
