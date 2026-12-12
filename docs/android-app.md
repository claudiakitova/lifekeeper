# The Android app

Selfkeeper for Android is the iPhone app built for Android phones, from the same code in [`mobile/`](../mobile/). It reads the day and place of your photos and the downloads you add, and nothing leaves the phone. What it does is described in [The iPhone app](iphone-app.md).

On Android:
- Reading where your photos were taken takes longer than on an iPhone, because Android gives each photo's place only with its full details.
- Screenshots are left out by their names ("Screenshot_…"), since Android doesn't mark them.
- Downloads are added from your Downloads folder or Google Drive. Selfkeeper reads them and never deletes them.
- The service steps under My data → "Add chats, posts and music" are Android's where they differ, for example WhatsApp's "⋮ → More → Export chat".

## 1. Try it on your Android phone (free)

Every pull request that changes the app builds a test version.

1. On GitHub, open the pull request's checks, or the latest **android-app** run in the Actions tab, and download **Selfkeeper-android** under Artifacts. You need to be signed in to GitHub.
2. Unzip it, send `Selfkeeper-0.1.0.apk` to your phone, and open it there. The first time, Android asks you to allow installing apps from your browser or Files.

The test version is signed with Android's shared test key. Before installing a real version over it, remove the test version, because Android updates an app only with the same key.

## 2. Releases on GitHub (free)

A real version is signed with Selfkeeper's own key, so every later version installs over it.

1. Once, make the key: a `.p12` file and its password. For example, with Java's keytool:
   ```
   keytool -genkeypair -keystore lifekeeper.p12 -storetype pkcs12 -alias lifekeeper -keyalg RSA -keysize 2048 -validity 10950
   ```
   Add two repository secrets (Settings → Secrets and variables → Actions): `ANDROID_KEYSTORE_B64`, the file in base64, and `ANDROID_KEYSTORE_PASSWORD`. Keep a copy of the file and its password somewhere safe: without them, the app can't be updated.
2. For each version, raise `version` and `android.versionCode` in [`mobile/app.json`](../mobile/app.json), merge, then run **android-app** by hand from the Actions tab. It saves a draft release, `android-v` and the version, with the `.apk` to install and the `.aab` for Google Play. Only you see a draft: publish it under Releases when it's ready.

## 3. Google Play

1. Make a developer account at play.google.com/console: a personal account, $25 once. Google asks for your ID and a card in your legal name, checks your email and phone with a code, and asks you to confirm an Android phone in the Play Console app. The developer name shown on Google Play is your choice; Google also shows your legal name, your country and the account's email.
2. Make a release with Selfkeeper's own key (section 2), and upload its `.aab` in Play Console. Google then keeps the key that signs the app for phones, and Selfkeeper's own key becomes the key for uploads.
3. Fill in the listing and Play Console's questions: everything to paste, and the graphics, are in [`mobile/store/play-listing.md`](../mobile/store/play-listing.md). That includes the declaration for reading the whole photo library, which Google reviews.
4. A personal account made after November 13, 2023 has to run a closed test first: at least 12 people opted in for 14 days in a row. Then apply for production. The steps, and a message for testers, are in the same file.
