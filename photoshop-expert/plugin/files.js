// Mikuda's own folder inside the plugin. No other folder can be reached.

const ownFiles = (storage) => {
  const folder = () => storage.localFileSystem.getDataFolder();
  return {
    async token(name) {
      return storage.localFileSystem.createSessionToken(await (await folder()).getEntry(name));
    },
    async create(name) {
      return (await folder()).createFile(name, { overwrite: true });
    },
  };
};

module.exports = { ownFiles };
