// Signs the Android release build with Selfkeeper's own key when one is given, so the app can be installed and later
// updated over itself. Without a key (a test build on a pull request, or on someone's own computer), the release build
// stays signed with Android's shared debug key, which is fine for trying it but not for publishing.
//
// The key is given when building, through environment variables:
//   LIFEKEEPER_KEYSTORE           path to the .p12 file
//   LIFEKEEPER_KEYSTORE_PASSWORD  its password
//   LIFEKEEPER_KEY_ALIAS          the key's name inside it (default "lifekeeper")
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_KEY = `
        release {
            if (System.getenv("LIFEKEEPER_KEYSTORE")) {
                storeFile file(System.getenv("LIFEKEEPER_KEYSTORE"))
                storeType "pkcs12"
                storePassword System.getenv("LIFEKEEPER_KEYSTORE_PASSWORD")
                keyAlias System.getenv("LIFEKEEPER_KEY_ALIAS") ?: "lifekeeper"
                keyPassword System.getenv("LIFEKEEPER_KEYSTORE_PASSWORD")
            }
        }`;

module.exports = function withAndroidSigning(config) {
  return withAppBuildGradle(config, (config) => {
    let gradle = config.modResults.contents;
    if (gradle.includes('LIFEKEEPER_KEYSTORE')) return config; // already done
    const keys = gradle.indexOf('signingConfigs {');
    const release = gradle.indexOf('release {', gradle.indexOf('buildTypes {'));
    const debugKey = gradle.indexOf('signingConfig signingConfigs.debug', release);
    if (keys < 0 || release < 0 || debugKey < 0) {
      throw new Error("with-android-signing: build.gradle doesn't look as expected; check the plugin against the new template");
    }
    gradle =
      gradle.slice(0, debugKey) +
      'signingConfig System.getenv("LIFEKEEPER_KEYSTORE") ? signingConfigs.release : signingConfigs.debug' +
      gradle.slice(debugKey + 'signingConfig signingConfigs.debug'.length);
    const opening = keys + 'signingConfigs {'.length;
    gradle = gradle.slice(0, opening) + RELEASE_KEY + gradle.slice(opening);
    config.modResults.contents = gradle;
    return config;
  });
};
