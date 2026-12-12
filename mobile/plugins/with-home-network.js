// Send to my phone: Lifekeeper on a computer offers the person's file over plain http on their home Wi-Fi (a private
// address, a random path, one download). Android refuses plain http unless the app allows it, so this allows it. The
// app only ever asks for such links after fromComputer() in src/core/link.ts has checked them. On iPhone, app.json's
// NSAllowsLocalNetworking does the same.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withHomeNetwork(config) {
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application?.[0];
    if (app) app.$['android:usesCleartextTraffic'] = 'true';
    return c;
  });
};
