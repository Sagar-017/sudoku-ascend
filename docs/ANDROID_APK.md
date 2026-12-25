# Building the Android APK locally (no Expo account)

The release APK is signed with the project's own key. **The key is not in this repo.**
Keep `ascend-release.keystore` and `keystore.properties` backed up: every future APK
and the Play Store upload must use the same key, or phones will refuse the update.

Needs: Node 22, JDK 17 and 21, Android command-line tools (SDK at `$ANDROID_HOME`).

```bash
npm install
npx expo prebuild --platform android --no-install   # generates android/ (not committed)
```

In the generated `android/app/build.gradle`, add a `release` signing config that reads
`keystore.properties` (storeFile, storePassword, keyAlias, keyPassword) and use it for
the `release` build type. Then:

```bash
cd android
ASCEND_KEYSTORE_PROPS=/path/to/keystore.properties NODE_ENV=production ./gradlew assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

`reactNativeArchitectures=armeabi-v7a,arm64-v8a` in `android/gradle.properties` keeps the
APK small and covers real phones (x86 is only for emulators).

Before each new release, raise `version` in `app.json` (and `android.versionCode`).
