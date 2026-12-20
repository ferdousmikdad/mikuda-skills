// Made by tools/build.js from plugin/ and script/. Do not change it here.
// Mikuda writes one line before this: what this piece of work needs.
const real = require;
const all = {
"check.js": (module, require) => {
// Checks the values of a command before anything runs. Unknown names, wrong
// types and numbers out of range are refused with words a brain can act on.

class Refused extends Error {}

const refuse = (where, why) => {
  throw new Refused(`${where}: ${why}`);
};

const num = (min, max, fallback) => ({
  tell: `${min} to ${max}`,
  fallback,
  check(value, where) {
    if (typeof value !== "number" || !Number.isFinite(value)) refuse(where, "must be a number");
    if (value < min || value > max) refuse(where, `must be from ${min} to ${max}`);
    return value;
  },
});

const text = (most, fallback) => ({
  tell: "text",
  fallback,
  check(value, where) {
    if (typeof value !== "string" || !value.trim()) refuse(where, "must be some text");
    if (value.length > most) refuse(where, `must be at most ${most} letters`);
    return value;
  },
});

const yes = (fallback) => ({
  tell: "true|false",
  fallback,
  check(value, where) {
    if (typeof value !== "boolean") refuse(where, "must be true or false");
    return value;
  },
});

const one = (choices, fallback) => ({
  tell: choices.join("|"),
  fallback,
  check(value, where) {
    if (!choices.includes(value)) refuse(where, `must be one of ${choices.join(", ")}`);
    return value;
  },
});

const color = (fallback) => ({
  tell: "#RRGGBB",
  fallback,
  check(value, where) {
    if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) refuse(where, "must be a colour like #463A96");
    return value;
  },
});

// A layer: the name given with "as", or its number.
const layer = () => ({
  tell: "layer",
  check(value, where) {
    const named = typeof value === "string" && /^[\w-]{1,40}$/.test(value);
    if (!named && !(Number.isInteger(value) && value > 0)) refuse(where, "must be a layer's name or number");
    return value;
  },
});

// A file in Mikuda's own folder. Never a path.
const file = (kinds) => ({
  tell: `name.${kinds.join("|")}`,
  check(value, where) {
    const fits = typeof value === "string" && /^[\w-][\w. -]{0,80}$/.test(value) && !value.includes("..");
    if (!fits) refuse(where, "must be a plain file name, not a path");
    if (!kinds.includes(value.split(".").pop().toLowerCase())) refuse(where, `must end in .${kinds.join(" or .")}`);
    return value;
  },
});

const list = (item, least, most) => ({
  tell: `[${item.tell}, ${least} to ${most} of them]`,
  check(value, where) {
    if (!Array.isArray(value)) refuse(where, "must be a list");
    if (value.length < least || value.length > most) refuse(where, `must have ${least} to ${most} things`);
    return value.map((each, at) => item.check(each, `${where}[${at}]`));
  },
});

const must = (kind) => ({ ...kind, needed: true });

const group = (fields) => ({
  tell: `{${Object.entries(fields)
    .map(([key, kind]) => `${key}${kind.needed ? "" : "?"}: ${kind.tell}${kind.fallback === undefined ? "" : ` (${kind.fallback})`}`)
    .join(", ")}}`,
  check(value, where) {
    if (!value || typeof value !== "object" || Array.isArray(value)) refuse(where, "must be a group of values");
    for (const key of Object.keys(value)) {
      if (!Object.prototype.hasOwnProperty.call(fields, key)) refuse(`${where}.${key}`, "is not known here");
    }
    const good = {};
    for (const [key, kind] of Object.entries(fields)) {
      if (value[key] !== undefined) good[key] = kind.check(value[key], `${where}.${key}`);
      else if (kind.needed) refuse(`${where}.${key}`, "is missing");
      else if (kind.fallback !== undefined) good[key] = kind.fallback;
    }
    return good;
  },
});

module.exports = { Refused, num, text, yes, one, color, layer, file, list, must, group };
},
"words.js": (module, require) => {
// Photoshop's own words (batchPlay) for shapes, text and styles. Only plain
// data is made here, so it can be tested without Photoshop.

const px = (value) => ({ _unit: "pixelsUnit", _value: value });
const percent = (value) => ({ _unit: "percentUnit", _value: value });
const degrees = (value) => ({ _unit: "angleUnit", _value: value });
const pick = (kind, value) => ({ _enum: kind, _value: value });
const byId = (id) => [{ _ref: "layer", _id: id }];

const rgb = (hex) => ({
  _obj: "RGBColor",
  red: parseInt(hex.slice(1, 3), 16),
  grain: parseInt(hex.slice(3, 5), 16), // Photoshop's word for green
  blue: parseInt(hex.slice(5, 7), 16),
});

const MODES = {
  normal: "normal", multiply: "multiply", screen: "screen", overlay: "overlay", soft_light: "softLight",
  hard_light: "hardLight", darken: "darken", lighten: "lighten", color: "color", luminosity: "luminosity",
};
const mode = (name) => pick("blendMode", MODES[name]);

const gradient = ({ colors, opacity }) => {
  const at = (index, all) => Math.round((index * 4096) / (all.length - 1));
  const clear = opacity || [100, 100];
  return {
    _obj: "gradientClassEvent",
    name: "Mikuda",
    gradientForm: pick("gradientForm", "customStops"),
    interfaceIconFrameDimmed: 4096,
    colors: colors.map((hex, index) => ({
      _obj: "colorStop", color: rgb(hex), type: pick("colorStopType", "userStop"), location: at(index, colors), midpoint: 50,
    })),
    transparency: clear.map((value, index) => ({
      _obj: "transferSpec", opacity: percent(value), location: at(index, clear), midpoint: 50,
    })),
  };
};

const filling = ({ fill, gradient: blend }) =>
  blend
    ? {
        _obj: "gradientLayer", gradient: gradient(blend), angle: degrees(blend.angle),
        type: pick("gradientType", blend.kind), dither: true,
      }
    : { _obj: "solidColorLayer", color: rgb(fill) };

const polygon = (points) => ({ _obj: "polygon", points: points.map(({ x, y }) => ({ _obj: "paint", horizontal: px(x), vertical: px(y) })) });
const rectangle = ({ x, y, w, h }) => ({ top: px(y), left: px(x), bottom: px(y + h), right: px(x + w) });

const lineStyle = ({ color, width, dash, inside }) => ({
  _obj: "strokeStyle",
  strokeStyleVersion: 2,
  strokeEnabled: true,
  fillEnabled: !!inside,
  strokeStyleLineWidth: px(width),
  strokeStyleLineDashOffset: { _unit: "pointsUnit", _value: 0 },
  strokeStyleMiterLimit: 100,
  strokeStyleLineCapType: pick("strokeStyleLineCapType", "strokeStyleButtCap"),
  strokeStyleLineJoinType: pick("strokeStyleLineJoinType", "strokeStyleRoundJoin"),
  strokeStyleLineAlignment: pick("strokeStyleLineAlignment", inside ? "strokeStyleAlignInside" : "strokeStyleAlignCenter"),
  strokeStyleScaleLock: false,
  strokeStyleStrokeAdjust: false,
  // Dashes are counted in widths of the line.
  strokeStyleLineDashSet: (dash || []).map((value) => ({ _unit: "noneUnit", _value: value / width })),
  strokeStyleBlendMode: mode("normal"),
  strokeStyleOpacity: percent(100),
  strokeStyleContent: { _obj: "solidColorLayer", color: rgb(color) },
  strokeStyleResolution: 72,
});

const makeShape = (shape, paint, line) => ({
  _obj: "make",
  _target: [{ _ref: "contentLayer" }],
  using: {
    _obj: "contentLayer",
    type: filling(paint),
    ...(shape ? { shape } : {}),
    ...(line ? { strokeStyle: line } : {}),
  },
});

const box = (place, round) => ({
  _obj: "rectangle", unitValueQuadVersion: 1, ...rectangle(place),
  topLeft: px(round), topRight: px(round), bottomLeft: px(round), bottomRight: px(round),
});
const ellipse = (place) => ({ _obj: "ellipse", ...rectangle(place) });

const spot = ({ x, y }) => ({ _obj: "paint", horizontal: px(x), vertical: px(y) });

// Points are {x, y, before, after}: the last two are where the curve's
// handles are.
const path = (points, closed) => ({
  _obj: "pathClass",
  pathComponents: [{
    _obj: "pathComponent",
    shapeOperation: pick("shapeOperation", "add"),
    subpathListKey: [{
      _obj: "subpathsList",
      closedSubpath: closed,
      points: points.map((point) => ({
        _obj: "pathPoint", anchor: spot(point), forward: spot(point.after || point),
        backward: spot(point.before || point), smooth: !!(point.before && point.after),
      })),
    }],
  }],
});

// A smooth curve through every point.
const smooth = (points) =>
  points.map((point, at) => {
    const last = points[at - 1];
    const next = points[at + 1];
    const from = last || point;
    const to = next || point;
    const lean = { x: (to.x - from.x) / 6, y: (to.y - from.y) / 6 };
    return {
      ...point,
      before: last && { x: point.x - lean.x, y: point.y - lean.y },
      after: next && { x: point.x + lean.x, y: point.y + lean.y },
    };
  });

// The triangle at the end of a line. It looks along the curve's last bit.
const arrowHead = (points, size) => {
  const end = points[points.length - 1];
  const from = end.before || points[points.length - 2];
  const angle = Math.atan2(end.y - from.y, end.x - from.x);
  const corner = (turn, far) => ({ x: end.x + Math.cos(angle + turn) * far, y: end.y + Math.sin(angle + turn) * far });
  return [corner(0, size), corner((Math.PI * 2) / 3, size * 0.75), corner((-Math.PI * 2) / 3, size * 0.75)];
};

const makeText = ({ text, font, fill, align, tracking, leading }, points) => {
  const words = text.replace(/\r\n|\n/g, "\r");
  return {
    _obj: "make",
    _target: [{ _ref: "textLayer" }],
    using: {
      _obj: "textLayer",
      textKey: words,
      textShape: [{ _obj: "textShape", char: pick("char", "paint"), orientation: pick("orientation", "horizontal") }],
      antiAlias: pick("antiAliasType", "antiAliasSmooth"),
      textStyleRange: [{
        _obj: "textStyleRange", from: 0, to: words.length,
        textStyle: {
          _obj: "textStyle", fontPostScriptName: font, size: { _unit: "pointsUnit", _value: points },
          tracking, autoLeading: false, leading: { _unit: "pointsUnit", _value: points * leading }, color: rgb(fill),
        },
      }],
      paragraphStyleRange: [{
        _obj: "paragraphStyleRange", from: 0, to: words.length,
        paragraphStyle: { _obj: "paragraphStyle", align: pick("alignmentType", align) },
      }],
    },
  };
};

const on = { enabled: true, present: true, showInDialog: true };
const linear = { _obj: "shapeCurveType", name: "Linear" };

const EFFECTS = {
  stroke: (v) => ["frameFX", {
    style: pick("frameStyle", { outside: "outsetFrame", inside: "insetFrame", center: "centeredFrame" }[v.where]),
    paintType: pick("frameFill", "solidColor"), mode: mode("normal"), opacity: percent(v.opacity), size: px(v.size), color: rgb(v.color),
  }],
  shadow: (v) => ["dropShadow", { ...shade(v), layerConceals: true }],
  inner_shadow: (v) => ["innerShadow", shade(v)],
  glow: (v) => ["outerGlow", glow(v)],
  inner_glow: (v) => ["innerGlow", { ...glow(v), innerGlowSource: pick("innerGlowSourceType", "edgeGlow") }],
  color: (v) => ["solidFill", { mode: mode(v.mode), opacity: percent(v.opacity), color: rgb(v.color) }],
  gradient: (v) => ["gradientFill", {
    mode: mode("normal"), opacity: percent(100), gradient: gradient(v), angle: degrees(v.angle),
    type: pick("gradientType", v.kind), reverse: false, dither: true, align: true, scale: percent(100),
  }],
  bevel: (v) => ["bevelEmboss", {
    highlightMode: mode("screen"), highlightColor: rgb(v.light), highlightOpacity: percent(v.light_opacity),
    shadowMode: mode("multiply"), shadowColor: rgb(v.dark), shadowOpacity: percent(v.dark_opacity),
    bevelTechnique: pick("bevelTechnique", v.hard ? "preciseMatte" : "softMatte"),
    bevelStyle: pick("bevelEmbossStyle", "innerBevel"), useGlobalAngle: false,
    localLightingAngle: degrees(v.angle), localLightingAltitude: degrees(v.height), strengthRatio: percent(v.depth),
    blur: px(v.size), bevelDirection: pick("bevelEmbossStampStyle", "in"), transferSpec: linear,
    antialiasGloss: false, softness: px(v.soft), useShape: false, useTexture: false,
  }],
};

function shade(v) {
  return {
    mode: mode("multiply"), color: rgb(v.color), opacity: percent(v.opacity), useGlobalAngle: false,
    localLightingAngle: degrees(v.angle), distance: px(v.distance), chokeMatte: px(v.spread), blur: px(v.blur),
    noise: percent(0), antiAlias: false, transferSpec: linear,
  };
}

function glow(v) {
  return {
    mode: mode("screen"), color: rgb(v.color), opacity: percent(v.opacity), glowTechnique: pick("matteTechnique", "softMatte"),
    chokeMatte: px(v.spread), blur: px(v.size), noise: percent(0), shadingNoise: percent(0), antiAlias: false,
    transferSpec: linear, inputRange: percent(50),
  };
}

const effects = (wanted) => {
  const all = { _obj: "layerEffects", scale: percent(100) };
  for (const [name, values] of Object.entries(wanted)) {
    const [key, body] = EFFECTS[name](values);
    all[key] = { _obj: key, ...on, ...body };
  }
  return all;
};
const effectKeys = (wanted) => Object.entries(wanted).map(([name, values]) => EFFECTS[name](values)[0]);

const custom = pick("presetKindType", "presetKindCustom");
const whole = { _ref: "channel", _enum: "channel", _value: "composite" };
const bent = (curve) => curve.map(({ from, to }) => ({ _obj: "paint", horizontal: from, vertical: to }));
// One curve for red, one for green, one for blue.
const threeCurves = (curves) => ({
  _obj: "curves", presetKind: custom,
  adjustment: ["red", "green", "blue"].map((name, at) => ({
    _obj: "curvesAdjustment", channel: { _ref: "channel", _enum: "channel", _value: name }, curve: bent(curves[at]),
  })),
});
const adjustment = ({ hue, levels, curve, balance }) => {
  if (balance) {
    const part = ({ red, green, blue } = { red: 0, green: 0, blue: 0 }) => [red, green, blue];
    return {
      _obj: "colorBalance", shadowLevels: part(balance.shadows), midtoneLevels: part(balance.middle),
      highlightLevels: part(balance.lights), preserveLuminosity: true,
    };
  }
  if (hue) {
    return {
      _obj: "hueSaturation", presetKind: custom, colorize: false,
      adjustment: [{ _obj: "hueSatAdjustmentV2", hue: hue.hue, saturation: hue.saturation, lightness: hue.lightness }],
    };
  }
  if (levels) {
    return {
      _obj: "levels", presetKind: custom,
      adjustment: [{ _obj: "levelsAdjustment", channel: whole, input: [levels.black, levels.white], gamma: levels.gamma }],
    };
  }
  return {
    _obj: "curves", presetKind: custom,
    adjustment: [{
      _obj: "curvesAdjustment", channel: whole,
      curve: bent(curve),
    }],
  };
};

module.exports = {
  px, percent, degrees, pick, byId, rgb, MODES, rectangle, polygon, lineStyle, makeShape, box, ellipse, path, smooth, arrowHead,
  makeText, effects, effectKeys, adjustment, threeCurves,
};
},
"light.js": (module, require) => {
// Sums about colour and shape, with no Photoshop in them.

const CHANNELS = ["red", "green", "blue"];
const keep = (value, least, most) => Math.min(most, Math.max(least, value));
const bright = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
const mean = (all) => CHANNELS.map((_, at) => all.reduce((sum, each) => sum + each[at], 0) / all.length);
// Above 0 is warm (orange), below 0 is cold (blue).
const warmth = (rgb) => (rgb[0] - rgb[2]) / Math.max(1, bright(rgb));

// The colour of the light on a thing: its lighter parts, but not the burnt ones.
const lightOn = (pixels) => {
  const good = pixels.filter((each) => Math.max(...each) < 251 && bright(each) > 24).sort((a, b) => bright(a) - bright(b));
  if (good.length < 12) return null;
  return mean(good.slice(Math.floor(good.length * 0.6), Math.ceil(good.length * 0.96)));
};

// What that light should be here: nearly white, with a little of the ground.
// People and clothes are a little warm by nature, so a little is left.
const wanted = (ground) => {
  const level = Math.max(1, bright(ground));
  const natural = [1.06, 0.98, 0.95];
  return natural.map((each, at) => each * (1 + 0.09 * keep(ground[at] / level - 1, -1, 1)));
};

// How far off the light is, from 0. Above 0 is too warm.
const offBy = (light, ground) => warmth(light) - warmth(wanted(ground).map((each) => each * 100));

// One curve for each channel that brings the light to what is wanted.
const matchCurves = (light, ground, strength) => {
  const level = bright(light);
  const aim = wanted(ground);
  return CHANNELS.map((_, at) => {
    const gain = keep((level * aim[at]) / Math.max(1, light[at]), 0.55, 1.8) ** (strength / 100);
    const low = Math.round(ground[at] * 0.05 * (strength / 100));
    const curve = [{ from: 0, to: low }];
    // Bends back to white, so bright places do not get flat.
    for (const from of [64, 128, 192]) curve.push({ from, to: Math.round(keep(low + from * (1 + (gain - 1) * (gain > 1 ? 1 - from / 340 : 1)), 0, 254)) });
    curve.push({ from: 255, to: Math.round(gain >= 1 ? 252 : 252 * gain ** 0.35) });
    return curve;
  });
};

// Grey dots for a ground that is not flat, the same every time.
const texture = (kind, width, height, strength) => {
  const SIZES = { wall: [[260, 0.9], [90, 0.8], [30, 0.5], [8, 0.4], [3, 0.5], [1, 0.8]], paper: [[14, 0.5], [4, 0.8], [1, 0.6]], grain: [[1, 1.4]] }[kind];
  let seed = 7;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };
  const sum = new Float32Array(width * height);
  for (const [size, weight] of SIZES) {
    const wide = Math.ceil(width / size) + 2;
    const grid = Float32Array.from({ length: wide * (Math.ceil(height / size) + 2) }, next);
    for (let y = 0; y < height; y += 1) {
      const row = Math.floor(y / size);
      const down = y / size - row;
      for (let x = 0; x < width; x += 1) {
        if (size === 1) { sum[y * width + x] += grid[row * wide + x] * weight; continue; }
        const at = Math.floor(x / size);
        const over = x / size - at;
        const a = row * wide + at;
        const sx = over * over * (3 - 2 * over);
        const sy = down * down * (3 - 2 * down);
        const top = grid[a] + (grid[a + 1] - grid[a]) * sx;
        const low = grid[a + wide] + (grid[a + wide + 1] - grid[a + wide]) * sx;
        sum[y * width + x] += (top + (low - top) * sy) * weight;
      }
    }
  }
  const dots = new Uint8Array(width * height * 3);
  for (let at = 0; at < sum.length; at += 1) dots.fill(keep(Math.round(128 + sum[at] * strength * 1.6), 0, 255), at * 3, at * 3 + 3);
  return dots;
};

// Where two pieces of line cross, or nothing.
const cross = (a, b, c, d) => {
  const [rx, ry, sx, sy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const over = rx * sy - ry * sx;
  if (Math.abs(over) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / over;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / over;
  return t > 0 && t < 1 && u > 0 && u < 1 ? { x: a.x + t * rx, y: a.y + t * ry } : null;
};

// The inner side of a tight bend runs over itself in a loop. Cut it out.
const withoutLoops = (line) => {
  const good = [line[0]];
  for (let at = 0; at < line.length - 1; at += 1) {
    let met = null;
    for (let other = Math.min(line.length - 2, at + 150); other > at + 1 && !met; other -= 1) {
      const spot = cross(good[good.length - 1], line[at + 1], line[other], line[other + 1]);
      if (spot) met = { spot, other };
    }
    if (met) {
      good.push(met.spot);
      at = met.other;
    }
    good.push(line[at + 1]);
  }
  return good;
};

// The outline of a band along a curve. points are {x, y, width}. from and to
// say which part of the width: -1 is one side, 1 the other.
const band = (points, from = -1, to = 1) => {
  const STEPS = 60;
  const line = [];
  const at = (index) => points[keep(index, 0, points.length - 1)];
  for (let index = 0; index < points.length - 1; index += 1) {
    const [a, b, c, d] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    for (let step = 0; step < STEPS || (index === points.length - 2 && step === STEPS); step += 1) {
      const t = step / STEPS;
      const mix = (key) => 0.5 * (2 * b[key] + (c[key] - a[key]) * t + (2 * a[key] - 5 * b[key] + 4 * c[key] - d[key]) * t * t + (3 * b[key] - a[key] - 3 * c[key] + d[key]) * t ** 3);
      const ease = t * t * (3 - 2 * t);
      line.push({ x: mix("x"), y: mix("y"), half: (b.width + (c.width - b.width) * ease) / 2 });
    }
  }
  const side = (part) => withoutLoops(line.map(({ x, y, half }, index) => {
    const before = line[Math.max(0, index - 1)];
    const after = line[Math.min(line.length - 1, index + 1)];
    const way = Math.atan2(after.y - before.y, after.x - before.x);
    return { x: x - Math.sin(way) * half * part, y: y + Math.cos(way) * half * part };
  }));
  return [...side(from), ...side(to).reverse()];
};

// Which place of a picture (0 to 1 each way) comes to a place in the document.
const homeOf = (corners) => {
  const [a, b, c, d] = corners;
  const [dx1, dy1, dx2, dy2] = [b.x - c.x, b.y - c.y, d.x - c.x, d.y - c.y];
  const [sx, sy] = [a.x - b.x + c.x - d.x, a.y - b.y + c.y - d.y];
  const under = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / under;
  const h = (dx1 * sy - sx * dy1) / under;
  const m = [b.x - a.x + g * b.x, d.x - a.x + h * d.x, a.x, b.y - a.y + g * b.y, d.y - a.y + h * d.y, a.y, g, h, 1];
  const back = [
    m[4] - m[5] * m[7], m[2] * m[7] - m[1], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3], m[0] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
  ];
  return (x, y) => {
    const w = back[6] * x + back[7] * y + back[8];
    return [(back[0] * x + back[1] * y + back[2]) / w, (back[3] * x + back[4] * y + back[5]) / w];
  };
};

// Four corners, in order round the shape, with no corner pushed in.
const isRound = (corners) => {
  const turns = corners.map((a, at) => {
    const [b, c] = [corners[(at + 1) % 4], corners[(at + 2) % 4]];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  });
  return turns.every((each) => each > 1) || turns.every((each) => each < -1);
};

// Pull a picture ({data, parts, width, height}) to four corners. Gives dots
// with a soft edge, and where they belong.
const pull = ({ data, parts, width, height }, corners) => {
  const xs = corners.map((each) => each.x);
  const ys = corners.map((each) => each.y);
  const [left, top] = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys))];
  const [wide, tall] = [Math.ceil(Math.max(...xs)) - left, Math.ceil(Math.max(...ys)) - top];
  const home = homeOf(corners);
  const dots = new Uint8Array(wide * tall * 4);
  const SPOTS = [0.17, 0.5, 0.83];
  const sum = [0, 0, 0, 0];
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      sum.fill(0);
      for (const down of SPOTS) {
        for (const over of SPOTS) {
          const [u, v] = home(left + x + over, top + y + down);
          if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) continue;
          const [px, py] = [keep(u * width - 0.5, 0, width - 1), keep(v * height - 0.5, 0, height - 1)];
          const [ax, ay] = [Math.floor(px), Math.floor(py)];
          const [bx, by] = [Math.min(width - 1, ax + 1), Math.min(height - 1, ay + 1)];
          const [fx, fy] = [px - ax, py - ay];
          for (const [spot, share] of [[ay * width + ax, (1 - fx) * (1 - fy)], [ay * width + bx, fx * (1 - fy)], [by * width + ax, (1 - fx) * fy], [by * width + bx, fx * fy]]) {
            const alpha = (parts > 3 ? data[spot * parts + 3] / 255 : 1) * share;
            for (let at = 0; at < 3; at += 1) sum[at] += data[spot * parts + at] * alpha;
            sum[3] += alpha;
          }
        }
      }
      if (sum[3] < 0.001) continue;
      const out = (y * wide + x) * 4;
      for (let at = 0; at < 3; at += 1) dots[out + at] = Math.round(sum[at] / sum[3]);
      dots[out + 3] = Math.round((sum[3] / 9) * 255);
    }
  }
  return { dots, left, top, width: wide, height: tall };
};

module.exports = { bright, mean, warmth, lightOn, wanted, offBy, matchCurves, texture, band, isRound, pull };
},
"commands.js": (module, require) => {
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
},
"tools.js": (module, require) => {
// The small steps the commands are made of, on the real Photoshop.

const { Refused } = require("./check.js");
const w = require("./words.js");
const { pull } = require("./light.js");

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

  // Every photo that can be seen, also inside groups.
  photos() {
    const all = [];
    const look = (list) => {
      for (const each of list) {
        if (!each.visible) continue;
        if (each.layers) look(each.layers);
        else if (each.kind === this.ps.constants.LayerKind.SMARTOBJECT && !each.isClippingMask) all.push(each);
      }
    };
    look(this.doc().layers);
    return all;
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

  // Everything the same colour as the photo's corners, then the rest.
  async pickPlain(it, like) {
    // The corners of what can be seen: a large photo may go past the document.
    const all = this.where(it);
    const { width, height } = this.doc();
    const [left, top] = [Math.max(0, all.x), Math.max(0, all.y)];
    const [right, bottom] = [Math.min(width, all.x + all.w), Math.min(height, all.y + all.h)];
    if (right - left < 8 || bottom - top < 8) throw new Refused("the photo is outside the document");
    const inset = Math.max(2, Math.min(right - left, bottom - top) * 0.015);
    const spots = [[left + inset, top + inset], [right - inset, top + inset], [left + inset, bottom - inset], [right - inset, bottom - inset]];
    for (const [index, [x, y]] of spots.entries()) {
      await this.play({
        _obj: index ? "addTo" : "set", _target: [{ _ref: "channel", _property: "selection" }],
        to: { _obj: "paint", horizontal: w.px(x), vertical: w.px(y) }, tolerance: Math.round(like), antiAlias: true, contiguous: true, merged: false,
      });
    }
    await this.play({ _obj: "inverse" });
    await this.play({ _obj: "contract", by: w.px(1), selectionModifyEffectAtCanvasBounds: false });
    await this.play({ _obj: "feather", radius: w.px(0.6) });
  }

  // A layer of dots made here. With 4 parts the last one is how much they show.
  async dots({ dots, left = 0, top = 0, width, height }) {
    const doc = await this.front();
    const before = new Set();
    this.find((each) => void before.add(each.id));
    await doc.createLayer({ name: "Dots" });
    const it = this.find((each) => !before.has(each.id));
    if (!it) throw new Error("Photoshop made nothing");
    const { imaging } = this.ps;
    const imageData = await imaging.createImageDataFromBuffer(dots, {
      width, height, components: dots.length / (width * height), chunky: true, colorProfile: "sRGB IEC61966-2.1", colorSpace: "RGB",
    });
    try {
      await imaging.putPixels({ documentID: doc.id, layerID: it.id, imageData, replace: true, targetBounds: { left, top } });
    } finally {
      imageData.dispose();
    }
    if (doc.layers[0].id !== it.id) await this.put(it, doc.layers[0], true);
    await this.free(it);
    return it;
  }

  async read(ask) {
    const { imageData } = await ask;
    try {
      return { data: await imageData.getData({ chunky: true }), parts: imageData.components, width: imageData.width, height: imageData.height };
    } finally {
      imageData.dispose();
    }
  }

  // Photoshop has a step for this (transform with four corners), but it does
  // nothing when a script asks. So the dots are moved here.
  async corners(it, to, name) {
    const b = this.where(it);
    const side = (a, c) => Math.hypot(to[a].x - to[c].x, to[a].y - to[c].y);
    const wide = Math.max(side(0, 1), side(3, 2)) / b.w;
    const tall = Math.max(side(0, 3), side(1, 2)) / b.h;
    const scale = Math.min(1, Math.max(wide, tall) * 1.5);
    const seen = await this.read(this.ps.imaging.getPixels({
      documentID: this.doc().id, layerID: it.id, componentSize: 8,
      sourceBounds: { left: Math.round(b.x), top: Math.round(b.y), right: Math.round(b.x + b.w), bottom: Math.round(b.y + b.h) },
      targetSize: { width: Math.max(1, Math.round(b.w * scale)), height: Math.max(1, Math.round(b.h * scale)) },
    }));
    const made = await this.dots(pull(seen, to));
    made.name = name;
    await this.put(made, it, true);
    const names = this.mine.get(this.doc().id);
    for (const [as, id] of names) if (id === it.id) names.set(as, made.id);
    await it.delete();
    return made;
  }

  // Small pictures as [red, green, blue] dots, to measure and not to show.
  async measure(it) {
    const doc = this.doc();
    const { imaging } = this.ps;
    const b = this.where(it);
    const from = { left: Math.max(0, Math.floor(b.x)), top: Math.max(0, Math.floor(b.y)), right: Math.min(doc.width, Math.ceil(b.x + b.w)), bottom: Math.min(doc.height, Math.ceil(b.y + b.h)) };
    if (from.right - from.left < 8 || from.bottom - from.top < 8) return null;
    const targetSize = { width: Math.min(160, from.right - from.left) };
    targetSize.height = Math.max(1, Math.round((targetSize.width * (from.bottom - from.top)) / (from.right - from.left)));
    const dots = ({ data, parts }) => Array.from({ length: data.length / parts }, (_, at) => [data[at * parts], data[at * parts + 1], data[at * parts + 2]]);
    const all = { documentID: doc.id, componentSize: 8 };
    const seen = await this.read(imaging.getPixels({ ...all, sourceBounds: from, targetSize, applyAlpha: true }));
    const whole = await this.read(imaging.getPixels({ ...all, targetSize: { width: 120 }, applyAlpha: true }));
    let mask = null;
    try {
      mask = await this.read(imaging.getLayerMask({ documentID: doc.id, layerID: it.id, kind: "user", sourceBounds: from, targetSize }));
    } catch { /* it has no mask: all of it counts */ }
    const wide = (size, data) => (x, y) => data[Math.min(size.height - 1, Math.floor((y * size.height) / seen.height)) * size.width + Math.min(size.width - 1, Math.floor((x * size.width) / seen.width))];
    const shown = mask ? wide(mask, mask.data) : () => 255;
    const its = dots(seen).filter((_, at) => shown(at % seen.width, Math.floor(at / seen.width)) > 235);
    return { its, whole: dots(whole), masked: !!mask, part: (its.length / (seen.width * seen.height)) * (((from.right - from.left) * (from.bottom - from.top)) / (doc.width * doc.height)) };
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
},
"plan.js": (module, require) => {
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
},
"selftest.js": (module, require) => {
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
},
"about.js": (module, require) => {
// What the plugin tells Mikuda about itself, so a new command needs no new
// Mikuda.

const { COMMANDS } = require("./commands.js");

// Both sides must speak the same way. Changed only when messages change.
const SPEAKS = 1;
const VERSION = "0.3.0";

const commandsInWords = () =>
  [
    "A step is {\"do\": command, \"as\": a short name for what it makes, ...values}. ? means it may be left out; (x) is used then. " +
      "Places are pixels from the top left. A layer is the name given with \"as\" or its number. A new thing lands in front.",
    ...Object.entries(COMMANDS).map(([name, command]) => `${name} ${command.check.tell}: ${command.about}.`),
  ].join("\n");

module.exports = { SPEAKS, VERSION, commandsInWords };
},
"session.js": (module, require) => {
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
  async answer({ do: what, number, work, steps, person }) {
    const send = (more) => void this.tell({ number, ...more }).catch(() => {});
    if (what === "plan") {
      const { done, ...result } = await this.plans.run({ work, steps }, (step) => send({ step }));
      await this.tell({ number, result, mine: this.mine() });
    } else if (what === "test") {
      // Only a plain file name in Mikuda's own folder, as photo.place checks.
      const photo = typeof person === "string" && /^[\w-]{1,60}\.(jpg|png)$/.test(person) ? person : null;
      const { good, why, stopped, untried, banner } = await selfTest(this.plans, work, (step) => send({ step: { do: step.do } }), photo);
      await this.tell({ number, result: { good, why, stopped, untried, banner }, mine: this.mine() });
    }
  }
}

module.exports = { Session };
}
};
const loaded = {};
const load = (name) => {
  const own = name.split("/").pop();
  if (!name.startsWith(".")) return real(name);
  if (!loaded[own]) { loaded[own] = { exports: {} }; all[own](loaded[own], load); }
  return loaded[own].exports;
};
const ps = real("photoshop");
const { storage, host } = real("uxp");
const disk = storage.localFileSystem;
const open = (place) => disk.getEntryWithUrl(`file:${place}`);
const entry = async (folder, name) => { try { return await folder.getEntry(name); } catch { return null; } };
let work = null;
try {
  work = { run: await open(MIKUDA.run), files: await open(MIKUDA.files) };
} catch {
  // The work is over, and its folder is gone.
}
if (work) {
  const { run, files } = work;
  const folder = {
    read: async (name) => { const it = await entry(run, name); try { return it && await it.read(); } catch { return null; } },
    write: async (name, text) => (await run.createFile(name, { overwrite: true })).write(text),
  };
  const own = {
    token: async (name) => {
      const it = await entry(files, name);
      if (!it) throw new Error(`there is no file ${name} in Mikuda's folder`);
      return disk.createSessionToken(it);
    },
    // A taken name gets a number: no file is ever replaced.
    create: async (name) => {
      const dot = name.lastIndexOf(".");
      let free = name;
      for (let number = 2; await entry(files, free); number += 1) free = `${name.slice(0, dot)}-${number}${name.slice(dot)}`;
      return files.createFile(free, { overwrite: false });
    },
    remove: async (name) => { const it = /^mikuda-test-/.test(name) && await entry(files, name); if (it) await it.delete(); },
  };
  const { Session } = load("./session.js");
  await new Session({ ps, files: own, folder, start: MIKUDA, photoshop: (host && host.version) || "" }).go();
}
