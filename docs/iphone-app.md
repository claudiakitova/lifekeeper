# The iPhone app

Lifekeeper for iPhone puts your life together in one place: your photos, chats, posts and music, month by month, with where you lived, your trips, the people you talked to, and notes in your own words. It looks back (On this day), around (who you're in touch with now) and ahead (anniversaries and your plans). Nothing leaves the phone. The code is in [`mobile/`](../mobile/).

<p align="center"><img src="images/iphone-app.png" alt="The iPhone app with a made-up life: My life with the years, a year, a month, People, Places and Now" width="800"></p>

This page is the way from here to the App Store, step by step. Steps 1 and 2 are free. You can stop after any step.

## What it does

- Five tabs at the bottom: My life (the years, then months, then photos), Now, People, Places (where I lived and trips) and My data (what it has read and keeps, adding more, starting over).
- It reads the day and place of every photo in the library, except screenshots. Photos aren't copied or sent anywhere.
- "Add chats, posts and music" (under My data) has plain steps for each service, a button that opens the service's page in your browser (WhatsApp and Google Maps open their apps), and "Add files" to bring the download in from Files or iCloud Drive. It reads the same exports as the computer version: WhatsApp (zipped or not), Telegram (`result.json`), Messenger and Instagram chats, Google location history and Timeline, Facebook, Instagram and X posts, stories and comments, calendars, Google Keep, LinkedIn, Spotify, YouTube, Netflix, Goodreads, Google searches, ChatGPT, time trackers, mood diaries, Flo, Android texts, and `my_events.csv`, `my_homes.csv` and `my_trips.csv`. Zips can be any size: only the text files inside are taken out, never the photos or videos. Gmail's `.mbox` is read on a computer for now.
- Each year and month shows things in the page's order: your notes first, then trips, work, where you were, who you talked to, what you listened to, watched and read, and your posts, diary, calendar and searches, folded until opened.
- "Your life so far" lists the years, photos, people, messages, trips, countries and homes, your first photo, your longest trip, who you wrote to most.
- "On this day" shows what happened on today's date in other years: notes, trips, photos, first messages, posts.
- "Now" shows who you're in touch with lately and who you've drifted from, anniversaries coming up, and your plans, written as notes with a date ahead.
- "People" lists who you wrote to most, the first and the last time, and your busiest year together.
- Under Places, what you say about where you lived wins over the guess, as `my_homes.csv` does on a computer.
- What Lifekeeper read on a computer, Gmail and very big exports included, comes to the phone with Send to my phone: the computer shows a QR code, the iPhone's camera opens it, and Open in Lifekeeper brings it in over the home Wi-Fi. The file (`lifekeeper exports --snapshot my-life.lifekeeper.json`) can also be added under Add files. Photos in it are counts by month and place. In months that have photos on the phone, the phone's photos count and the file's don't, so nothing is counted twice.
- A made-up life (Mira, from the [demo](../demo/)) with her photos, chats, posts and music, to look around before sharing anything.

The phone reads files exactly as the computer does. The app's tests replay every case the toolkit's own tests check, and the demo person's whole folder of exports, and compare the results with the Python code's: places, homes, trips, chats, posts, music and the rest.

## 1. Try it on your iPhone today (free)

You need a computer (Mac or Windows) and your iPhone on the same Wi-Fi.

1. On the iPhone, install **Expo Go** from the App Store.
2. On the computer, install **Node.js** (the LTS version) from nodejs.org.
3. Open a terminal and run:
   ```
   git clone https://github.com/claudiakitova/lifekeeper.git
   cd lifekeeper/mobile
   npm install
   npx expo start
   ```
4. A QR code appears. Point the iPhone's camera at it and tap the link. The app opens in Expo Go.

In Expo Go, the photo permission question says "Expo Go" instead of "Lifekeeper". That's normal; the real app says Lifekeeper. If the QR code doesn't connect (some networks block it), run `npx expo start --tunnel` instead.

## 2. An Expo account (free)

Expo builds the real app in its cloud, so you don't need a Mac or Xcode.

1. Sign up at expo.dev.
2. In `lifekeeper/mobile`, run `npx eas-cli@latest login`, then `npx eas-cli@latest init`. This links the app to your account and adds its project ID to `app.json`. Commit that change, or send me the ID and I'll add it.

## 3. An Apple Developer account ($99 a year)

You need it for TestFlight (testing on other people's iPhones) and for the App Store.

1. Enroll at developer.apple.com/programs/enroll, or in the **Apple Developer** app on your iPhone, which is usually quicker.
2. Choose **Individual** or **Organization**:
   - With Individual, the App Store shows your legal name as the seller.
   - With Organization, the App Store shows the organization's name. You need a registered company and a free D-U-N-S number, which takes longer.
3. Apple usually approves within a day or two.

The app's ID is `io.github.claudiakitova.lifekeeper`. It can be changed in `mobile/app.json` until the first upload. After that it's permanent.

## 4. The first real build, to TestFlight

On your computer, in `lifekeeper/mobile`:

```
npx eas-cli@latest build --platform ios --profile production
```

The first time, it asks you to sign in with your Apple ID and offers to create the signing certificate and profile. Say yes to each. The build runs in Expo's cloud and takes about 15–30 minutes. Then:

```
npx eas-cli@latest submit --platform ios --latest
```

This creates the app in App Store Connect (if it isn't there yet) and uploads the build. Within an hour it appears in TestFlight:

- You and your team (up to 100 people added in App Store Connect) install the **TestFlight** app and the build appears. No review needed.
- For anyone else (up to 10,000), add them as external testers, or make a public link. The first build goes through a short Beta App Review.

After this first build, the next ones can run from GitHub: add an `EXPO_TOKEN` secret to the repository (expo.dev → Account settings → Access tokens) and run **iphone-build** from the Actions tab. It builds and sends the new version to TestFlight.

## 5. The App Store

In App Store Connect, open the app and fill in:

| What | Where it is |
|---|---|
| Name, subtitle, description, keywords | [`mobile/store/listing.md`](../mobile/store/listing.md) |
| Support and marketing URL | `https://nubifere.com/lifekeeper/` |
| Privacy policy URL | `https://nubifere.com/lifekeeper/privacy/`, the same text as [`mobile/store/privacy-policy.md`](../mobile/store/privacy-policy.md) |
| App Privacy questions | "Data Not Collected" (details in [`review-notes.md`](../mobile/store/review-notes.md)) |
| Notes for App Review | [`mobile/store/review-notes.md`](../mobile/store/review-notes.md) |
| Age rating | Answer "None" to every question: 4+ |
| Price | Free |
| Screenshots | See below |

App Store Connect asks for screenshots at the largest iPhone size it lists. The easiest way: on the biggest iPhone you can borrow (a Pro Max or Plus), open Lifekeeper, choose the made-up life, and take screenshots of My life, a year, a month, Places and People (side button + volume up). Made-up data keeps your own life out of the store.

## What comes next

1. Asking Claude about your past ("when did I first talk to Anna?"), your present ("what's changed lately?") and your future ("help me plan August, like the trips I loved"). Lifekeeper searches your records on the phone and sends only the question and the few lines that match; every sentence of an answer has to point to a record, as on a computer. People use their own Claude key, so the app stays free; the model built into newer iPhones is the free choice that never leaves the phone.
2. Telegram without a computer. You sign in to Telegram inside Lifekeeper once, and it fetches your history straight from Telegram through its official export (the Takeout API that Telegram Desktop uses), then signs out. Needs a development build.
3. Sending a WhatsApp chat or a Safari download straight to Lifekeeper from the share sheet. Needs a development build.
4. Finding the people in your photos on the phone. iPhone's own names for people in Photos aren't available to other apps, so naming happens in Lifekeeper.
5. Saving your notes as `my_events.csv` and `my_homes.csv`, and an encrypted copy in Files, so they can move to a computer.
