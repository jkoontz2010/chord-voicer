// Xcode's user script sandbox blocks the "Bundle React Native code and images"
// phase (node) from reading the build products folder, which fails Release builds.
const { withXcodeProject } = require('expo/config-plugins');

module.exports = function withNoScriptSandbox(config) {
  return withXcodeProject(config, (cfg) => {
    const configs = cfg.modResults.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configs)) {
      const settings = configs[key].buildSettings;
      if (settings && settings.PRODUCT_NAME !== undefined) {
        settings.ENABLE_USER_SCRIPT_SANDBOXING = 'NO';
      }
    }
    return cfg;
  });
};
