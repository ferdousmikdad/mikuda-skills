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
