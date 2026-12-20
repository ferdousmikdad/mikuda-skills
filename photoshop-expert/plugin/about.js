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
