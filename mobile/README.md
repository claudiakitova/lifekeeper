# Lifekeeper for iPhone and Android

The phone version of Lifekeeper: your photos, chats, posts and music in one place, month by month, with trips, homes, people, On this day, and notes and plans of your own. It reads the same exports as the computer version, and nothing leaves the phone. For what it does and how to get it onto an iPhone, see [docs/iphone-app.md](../docs/iphone-app.md); for Android, [docs/android-app.md](../docs/android-app.md).

It's an [Expo](https://expo.dev) app (React Native, TypeScript), SDK 58. Everything it uses is in Expo Go, so it runs on an iPhone or an Android phone without a build.

## Run it

```
npm install
npx expo start          # scan the QR code with the iPhone's camera (on Android, in the Expo Go app); it opens in Expo Go
npx expo start --web    # the screens in a browser, with the made-up life (photos can't be read there)
```

## Check it

```
npm test                # places, dates and the timeline against the Python toolkit
npm run typecheck
npx expo lint
```

The tests need nothing but Node 22.

## How it's put together

| Folder | What's in it |
|---|---|
| `src/core/` | Plain TypeScript with no phone code, tested with Node: the export readers (`readers.ts`), zips of any size (`zip.ts`), Python-like text and CSV (`text.ts`), places, homes and trips (`places.ts`), the timeline (`life.ts`), On this day, life so far, lately and coming up (`moments.ts`), the made-up life and the list of services. |
| `src/data/` | The phone: reading the photo library, taking in downloads from Files (`imports.ts`), keeping JSON files in the app's folder, loading the town list, and Mira's made-up life (`sample-life.json`, made by `npm run sample`). |
| `src/ui/` | Shared pieces: the colors, text, cards, buttons, and the state every screen shares (`LifeContext`). |
| `src/app/` | The screens, one file each ([Expo Router](https://docs.expo.dev/router/introduction/)): the five tabs in `(tabs)/`, and the year, month, photo, note, Where I lived and Add chats screens that open over them. |
| `tests/` | Node tests, and `fixtures/`: what the Python toolkit answers, made by `scripts/make_fixtures.py`. `walk.ts` walks a folder of exports the way the toolkit does. |
| `store/` | App Store texts, the privacy policy, notes for App Review. |

## The same answers as the toolkit

The readers, places and timeline rules are ports of [`toolkit/lifekeeper/lifekeeper.py`](../toolkit/lifekeeper/lifekeeper.py) and [`places.py`](../toolkit/lifekeeper/places.py). `scripts/make_fixtures.py` runs the Python code and saves its answers:

- every case in the toolkit's own format tests (`tests/test_page.py`), with the files each test writes, picked up automatically;
- the demo person's whole folder of exports, and her trips;
- thousands of locations and made-up years of travel.

`npm test` replays them through the app and fails if it gives a different answer. GitHub makes the fixtures again from the current Python code on every push, so a change on either side that breaks the match shows up. Photos inside downloads and Gmail's `.mbox` are the two things the phone reads differently (it has its own photo library; mail stays on the computer for now). A snapshot (`lifekeeper.py --snapshot`, read by `mergeSnapshot` in `readers.ts`) carries both to the phone: `tests/snapshot.test.ts` checks that the demo's snapshot gives the same months and trips as the demo's folder, and that photos on the phone and in the snapshot are counted once.

When you change a reader, `places.py` or how the page shows things, change both sides, run `npm run fixtures` and `npm test`, and commit both. After changing the demo, run `npm run sample`. `assets/towns.tsv.gz` must stay the same file as `toolkit/lifekeeper/cities.tsv.gz` (a test checks).

## Rules

The [toolkit's rules](../CONTRIBUTING.md) hold here too:

- Nothing goes over the internet. The app opens a service's download page in Safari only when someone presses the button. The one thing it downloads is the person's own file from Send to my phone on their computer: only from an address on the home network (`src/core/link.ts` checks it), and only after they tap Add it.
- Photos are only read: never copied, changed or deleted. The app keeps each photo's day and place.
- From downloads, only the text parts the readers use are kept (`wanted()` in `readers.ts`); photos and videos inside them never are.
- What someone says wins: notes and homes are kept apart from what's worked out, and are applied again after every read.
- Plain words and readable dates ([Readable on a hard day](../docs/readable-on-a-hard-day.md)). Text follows the iPhone's text size setting.
- No real personal data in the repository, screenshots or tests. Use the made-up life.

## Build and release

With [EAS](https://docs.expo.dev/eas/): `npx eas-cli@latest build --platform ios --profile production`, then `npx eas-cli@latest submit --platform ios --latest`. The first time needs an Expo account and an Apple Developer account; [docs/iphone-app.md](../docs/iphone-app.md) has the steps. After that, the **iphone-build** workflow in GitHub Actions builds and sends new versions to TestFlight.
