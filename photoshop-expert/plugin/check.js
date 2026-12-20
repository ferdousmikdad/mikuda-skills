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
