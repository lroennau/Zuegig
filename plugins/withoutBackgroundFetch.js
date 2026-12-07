// Config plugin: removes the `fetch` background mode from Info.plist.
//
// expo-task-manager adds `fetch` automatically, but Zügig only uses the `location`
// background mode. App Review checks that every declared background mode is actually used,
// so the unused one goes. Expo applies the task manager's plugin after the plugins from
// app.json, and the most recently added modifier runs first, so this filter sees the final list.
const { withInfoPlist } = require('expo/config-plugins');

module.exports = function withoutBackgroundFetch(config) {
  return withInfoPlist(config, (cfg) => {
    const modes = cfg.modResults.UIBackgroundModes;
    if (Array.isArray(modes)) {
      cfg.modResults.UIBackgroundModes = modes.filter((mode) => mode !== 'fetch');
    }
    return cfg;
  });
};
