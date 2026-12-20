// Mikuda's own folder inside the plugin. No other folder can be reached, and
// no file there is ever replaced: a taken name gets a number.

const ownFiles = (storage) => {
  const system = storage.localFileSystem;
  const there = async (name) => {
    try {
      return await (await system.getDataFolder()).getEntry(name);
    } catch {
      return null;
    }
  };
  return {
    async token(name) {
      const entry = await there(name);
      if (!entry) throw new Error(`there is no file ${name} in Mikuda's folder`);
      return system.createSessionToken(entry);
    },
    async create(name) {
      const dot = name.lastIndexOf(".");
      let free = name;
      for (let number = 2; await there(free); number += 1) free = `${name.slice(0, dot)}-${number}${name.slice(dot)}`;
      return (await system.getDataFolder()).createFile(free, { overwrite: false });
    },
    // Only the test page removes files, and only its own.
    async remove(name) {
      const entry = /^mikuda-test-/.test(name) && (await there(name));
      if (entry) await entry.delete();
    },
  };
};

module.exports = { ownFiles };
