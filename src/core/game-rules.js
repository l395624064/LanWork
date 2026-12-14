"use strict";

// Shared by the offline page, the remote workbench, and the Node.js bridge.
const LanWorkGames = (() => {
  const presets = typeof module !== "undefined" && module.exports
    ? require("./group-presets.js") : globalThis.LanWorkGroupPresets;
  const list = [{
    id: presets.game.gameId,
    version: 1,
    name: "五子棋",
    info: presets.game.info,
    rules: presets.game.rules
  }];
  return {list, get: id => list.find(item => item.id === id)};
})();

if (typeof module !== "undefined" && module.exports) module.exports = LanWorkGames;
if (typeof window !== "undefined") window.LanWorkGames = LanWorkGames;
