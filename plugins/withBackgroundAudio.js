// Config plugin: adds the `audio` background mode to Info.plist (iOS only).
//
// The destination alarm keeps ringing while the display is locked: background location keeps
// the JS running during a ride, and the `audio` mode lets the alarm sound start and play there.
// expo-audio's own plugin would also add Android media-playback foreground-service permissions,
// which Zügig does not need (Android plays the sound from the location foreground service),
// so it runs with `enableBackgroundPlayback: false` and this plugin covers iOS.
const { withInfoPlist } = require('expo/config-plugins');

module.exports = function withBackgroundAudio(config) {
  return withInfoPlist(config, (cfg) => {
    const modes = Array.isArray(cfg.modResults.UIBackgroundModes) ? cfg.modResults.UIBackgroundModes : [];
    if (!modes.includes('audio')) modes.push('audio');
    cfg.modResults.UIBackgroundModes = modes;
    return cfg;
  });
};
