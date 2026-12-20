const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const skill = path.join(__dirname, "../photoshop-expert");
const { Plans } = require(path.join(skill, "plugin/plan.js"));
const { tryDesigns } = require(path.join(skill, "plugin/selftest.js"));
const { pretend } = require("./pretend.js");

const read = (name) => fs.readFileSync(path.join(skill, name), "utf8");
// The list of commands is made by tools/build.js.
const recipes = fs.readdirSync(path.join(skill, "recipes")).filter((each) => each !== "commands.md");
const fonts = ["Arial-Black", "Arial-BoldMT", "ArialMT"];
const start = () => {
  const world = pretend({ fonts });
  return { ...world, plans: new Plans(world.ps, world.files) };
};

test("the whole guide fits in what Mikuda sends with one request", () => {
  const guide = read("guide.md");
  assert.ok([...guide].length <= 4500, `${[...guide].length} letters`);
  // Mikuda sends a part under "## " only when the request matches it.
  assert.doesNotMatch(guide, /^## /m);
});

test("the guide names every recipe, and no other", () => {
  const named = read("guide.md").match(/only those you need: ([^.]+)\./)[1].split(", ");
  assert.deepEqual(named.sort(), recipes.map((each) => each.replace(".md", "")).sort());
});

test("every recipe has its parts, and its commands run", async () => {
  for (const name of recipes) {
    const text = read(`recipes/${name}`);
    for (const part of ["Looks like", "Layers", "Values", "Commands", "Mistakes"]) assert.ok(text.includes(`**${part}`), `${name}: ${part}`);
    const steps = JSON.parse(text.match(/```json\n([\s\S]*?)```/)[1]);
    const result = await start().plans.run({ work: 1, steps: [{ do: "document.new", width: 1080, height: 1350 }, ...steps] });
    assert.equal(result.how, "finished", `${name}: ${result.why}`);
  }
});

test("the example design runs with the stand-ins, named and in groups", async () => {
  const { plans, ps } = start();
  const design = JSON.parse(read("examples/hiring.json"));
  const result = await tryDesigns(plans, [...JSON.parse(read("examples/stand-ins.json")), design], 1);
  assert.ok(result.good, result.why);
  assert.equal(ps.app.documents.length, 0);
  const { layers } = result.results.at(-1).done.find((step) => step.do === "document.read");
  assert.ok(layers.length <= 8, "loose layers");
  assert.ok(["Contact", "Notes", "Photos", "Title", "Grid"].every((name) => layers.some((each) => each.name === name)));
});

test("no line looks like a private number, or Mikuda would leave it out", () => {
  for (const name of ["guide.md", "sources.md", "recipes/commands.md", ...recipes.map((each) => `recipes/${each}`)]) {
    assert.doesNotMatch(read(name), /\d(?:[ .-]*\d){8}/, name);
    assert.doesNotMatch(read(name), /\b(password|secret|token|pin)\b/i, name);
    for (const word of read(name).split(/\s+/)) assert.ok([...word].length < 20 || !/\d/.test(word) || !/[a-z]/i.test(word) || /[\\/]/.test(word), `${name}: ${word}`);
  }
});

test("nothing of the other company is in the skill", () => {
  const all = ["guide.md", "sources.md", "examples/hiring.json", ...recipes.map((each) => `recipes/${each}`)].map(read).join("\n");
  assert.doesNotMatch(all, /intelligen|thodupuzha|\+91/i);
});
