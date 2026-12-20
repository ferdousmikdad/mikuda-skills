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

const chooseFont = (fonts, wanted = ["Poppins-Bold", "Arial-BoldMT", "Helvetica-Bold"]) => {
  const names = [...fonts].map((font) => font.postScriptName);
  return wanted.find((each) => names.includes(each)) || names[0];
};

// A cloud like Mikuda's face, as points round (x, y): wide bumps, then back
// to the start.
const cloud = (x, y, r) => {
  const points = [];
  for (let at = 0; at < 32; at += 1) {
    const turn = (at / 32) * Math.PI * 2;
    const far = r * (0.9 + 0.1 * Math.cos(turn * 8));
    points.push({ x: Math.round(x + Math.cos(turn) * far * 1.08), y: Math.round(y + Math.sin(turn) * far) });
  }
  return [...points, points[0]];
};

// The Test's banner: the maker of Mikuda, in front of Mikuda's face drawn as a
// soft glowing line. Made only when Mikuda gave the photo; it stays open.
const banner = (fonts, person) => {
  const bold = chooseFont(fonts, ["HelveticaNeue-Bold", "Poppins-Bold", "Arial-BoldMT"]);
  const plain = chooseFont(fonts, ["HelveticaNeue", "Poppins-Regular", "ArialMT", "Helvetica"]);
  const serif = chooseFont(fonts, ["Didot-Italic", "PlayfairDisplay-Italic", "Georgia-Italic", "TimesNewRomanPS-ItalicMT", "Times-Italic"]);
  const light = "#E9F5FF";
  return [
    { do: "document.new", as: "ground", width: 1080, height: 1350, name: "Mikuda by Ferdous Mikdad", fill: "#0C0C0E" },
    { do: "shape.ellipse", as: "lamp", x: 420, y: -520, w: 1200, h: 1100, fill: "#55555C", name: "Light" },
    { do: "layer.blur", layer: "lamp", radius: 240 },
    { do: "shape.line", as: "face", points: cloud(540, 560, 430), curved: true, color: light, width: 22, name: "Mikuda line" },
    { do: "shape.ellipse", as: "eye1", x: 352, y: 470, w: 44, h: 96, fill: light, name: "Left eye" },
    { do: "shape.ellipse", as: "eye2", x: 684, y: 470, w: 44, h: 96, fill: light, name: "Right eye" },
    { do: "layer.group", as: "logo", layers: ["face", "eye1", "eye2"], name: "Mikuda face" },
    { do: "layer.copy", as: "halo", layer: "logo", name: "Mikuda glow" },
    { do: "layer.order", layer: "halo", below: "logo" },
    { do: "layer.blur", layer: "halo", radius: 60 },
    { do: "style.set", layer: "halo", color: { color: "#3FA2FF" } },
    { do: "layer.blend", layer: "halo", mode: "screen", opacity: 95 },
    { do: "layer.blur", layer: "logo", radius: 7 },
    { do: "style.set", layer: "logo", glow: { color: "#5AB8FF", opacity: 70, size: 40 } },
    { do: "photo.place", as: "me", file: person, x: -10, y: -60, w: 1100, h: 1100, fit: "cover", name: "Ferdous" },
    { do: "photo.cutout", layer: "me" },
    { do: "photo.match", layer: "me", strength: 60 },
    { do: "layer.adjust", layer: "me", hue: { saturation: -35 }, name: "Calm colour" },
    { do: "layer.adjust", layer: "me", curve: [{ from: 0, to: 0 }, { from: 64, to: 48 }, { from: 190, to: 200 }, { from: 255, to: 255 }], name: "Contrast" },
    { do: "photo.edges", layer: "me", shrink: 1, soft: 1, blend: 55 },
    { do: "shape.box", as: "fade", x: 0, y: 760, w: 1080, h: 590, gradient: { colors: ["#0C0C0E", "#0C0C0E"], opacity: [92, 0], angle: 90 }, name: "Dark below" },
    { do: "text.add", as: "left", text: "MIKUDA", font: plain, size: 22, fill: "#D6D6D6", x: 88, y: 92 },
    { do: "text.add", as: "right", text: "VOICE ASSISTANT", font: plain, size: 22, fill: "#D6D6D6", align: "right", x: 992, y: 92 },
    { do: "text.add", as: "say", text: "TALK TO YOUR COMPUTER. MIKUDA CLICKS,\rTYPES, FINDS AND DESIGNS FOR YOU", font: plain, size: 33, leading: 1.15, fill: "#F2F2F2", align: "center", x: 540, y: 800 },
    { do: "text.add", as: "title", text: "Meet\rMikuda.", font: serif, size: 190, leading: 0.85, fill: "#FFFFFF", align: "center", x: 540, y: 885 },
    { do: "style.set", layer: "title", gradient: { colors: ["#8A8A8A", "#FFFFFF"], angle: 0 } },
    { do: "effect.glass", as: "card", x: 330, y: 1168, w: 420, h: 78, round: 10, blur: 18, tint_opacity: 10, edge: 1, shadow: 0, name: "Glass card" },
    { do: "shape.line", as: "mark", points: cloud(382, 1207, 20), curved: true, color: "#FFFFFF", width: 3, name: "Small Mikuda" },
    { do: "text.add", as: "card_words", text: "Just say what you need.\rMikuda does it on your computer.", font: plain, size: 21, leading: 1.2, fill: "#FFFFFF", align: "center", x: 568, y: 1180 },
    { do: "shape.line", as: "rule", points: [{ x: 80, y: 1268 }, { x: 1000, y: 1268 }], color: "#4A4A50", width: 1.5, name: "Line" },
    { do: "photo.place", as: "small_me", file: person, x: 82, y: 1286, w: 42, h: 42, fit: "cover", name: "Small photo" },
    { do: "layer.mask", layer: "small_me", shape: "ellipse", x: 82, y: 1286, w: 42, h: 42 },
    { do: "text.add", as: "name", text: "Ferdous Mikdad | Maker", font: bold, size: 17, fill: "#E6E6E6", x: 134, y: 1289 },
    { do: "text.add", as: "site", text: "ferdousmikdad.com", font: plain, size: 14, fill: "#9A9AA0", x: 134, y: 1312 },
    { do: "text.add", as: "free", text: "FREE · MAC AND WINDOWS", font: plain, size: 13, tracking: 400, fill: "#B0B0B6", align: "right", x: 998, y: 1302 },
    { do: "layer.group", as: "top", layers: ["left", "right"], name: "Top" },
    { do: "layer.group", as: "words", layers: ["say", "title"], name: "Title" },
    { do: "layer.group", as: "glass", layers: ["card", "mark", "card_words"], name: "Card" },
    { do: "layer.group", as: "foot", layers: ["rule", "small_me", "name", "site", "free"], name: "Maker" },
    { do: "document.picture", width: 1080 },
  ];
};

async function selfTest(plansRunner, work, seen = () => {}, person = null) {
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
  let bad = results.find((result) => result.how !== "finished");
  const untried = Object.keys(COMMANDS).filter((name) => !tried.has(name));
  // Then the banner, which the person keeps and can change.
  let made_banner = false;
  if (!bad && !untried.length && person) {
    const result = await plansRunner.run({ work, steps: banner(tools.fonts(), person) }, (step) => {
      if (step.jpeg) picture = step.jpeg;
      seen(step);
    });
    results.push(result);
    if (result.how !== "finished") bad = result;
    else made_banner = true;
  }
  return { good: !bad && !untried.length, stopped: !!bad && bad.how === "stopped", why: bad && (bad.wrong || `step ${bad.step}: ${bad.why}`), untried, picture, results, banner: made_banner };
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

module.exports = { selfTest, tryDesigns, plans, banner, cloud };
