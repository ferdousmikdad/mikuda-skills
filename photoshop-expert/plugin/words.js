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
