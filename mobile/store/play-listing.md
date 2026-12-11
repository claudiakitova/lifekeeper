# Google Play listing

Copy these into Play Console. The limits are Google's. The steps from a new account to a published app are in [docs/android-app.md](../../docs/android-app.md#3-google-play).

## App name (30 characters)

Lifekeeper

If Google says the name is too close to another app's: **Lifekeeper: My Life Timeline** (28).

## Short description (80)

Your photos, chats and posts, month by month. Nothing leaves your phone.

## Full description (4,000)

Lifekeeper puts your life together in one place: your photos, chats, posts and music, month by month. Where you lived, every trip, the people you talked to, the songs of each summer, and the moments you add in your own words.

Nothing leaves your phone. Lifekeeper has no account, no ads and no tracking. It reads the day and place of each photo, and the downloads you choose to add. Your pictures are never copied, changed or sent anywhere.

WHAT YOU GET
• Your years, month by month: where you were, who you talked to most, what you listened to, watched and read, and what you posted.
• Your trips, worked out for you: "Lisbon (Portugal), Aug 13–21, 2021, 9 days, 22 photos".
• Your life so far: your years, people, trips, countries and homes, your first photo, your longest trip.
• On this day: what happened on today's date in other years.
• Now: who you're in touch with lately, anniversaries coming up, and the plans you write down.
• Notes of your own: a move, a job, a person, a birth, a loss. They come first in every month.
• Where you lived, year by year. If Lifekeeper guesses wrong, say where you lived, and that wins.
• Plain words and real dates, easy to read on a hard day. Large text and dark mode follow your phone's settings.

ADD YOUR DOWNLOADS
Every service lets you download a copy of your data. Lifekeeper shows you how, step by step, for Google, Instagram, Facebook, WhatsApp, Telegram, Spotify, Netflix, LinkedIn, X, ChatGPT and more, then reads the file on your phone. Big zips are fine: it keeps only the text parts, never the photos or videos inside.

LOOK AROUND FIRST
Not ready to share anything? Look around a made-up life first: her photos, chats, posts and music.

FREE AND OPEN
Lifekeeper is the phone version of a free, open-source toolkit for keeping your own life archive on your own devices: github.com/claudiakitova/lifekeeper

## Graphics

- App icon (512 × 512): [play/icon-512.png](play/icon-512.png)
- Feature graphic (1024 × 500): [play/feature-graphic.png](play/feature-graphic.png)
- Phone screenshots (2 to 8): on your phone, open Lifekeeper, tap "Look around a made-up life first", and take screenshots of the first screen, a year, a month, Trips and Where I lived (power and volume down). The made-up life keeps your own out of the store.

## Store settings

- App category: Lifestyle
- Website: https://nubifere.com/lifekeeper/
- Email: the developer email you chose for the account. Google shows it on the app's page.
- Privacy policy: https://nubifere.com/lifekeeper/privacy/

## Release notes (500)

The first version: your photos, chats, posts and music in one place, month by month, with trips, homes, people, On this day, and notes and plans of your own.

# Play Console's questions (Policy → App content)

- **Privacy policy:** https://nubifere.com/lifekeeper/privacy/
- **App access:** All functionality is available without special access. There's no sign-in.
- **Ads:** No, the app doesn't contain ads.
- **Content rating:** it isn't a game. Answer No to every question: violence, sexuality, language, drugs, gambling, users talking to each other, sharing the user's location, and digital purchases. Lifekeeper reads where photos were taken, but it never shares that with anyone.
- **Target audience:** 18 and over.
- **News app:** No.
- **Advertising ID:** No. The app doesn't use it.
- **Government app, financial features, health app:** No, none, no.
- **Data safety:** "Does your app collect or share any of the required user data types?" No. That's accurate because the app makes no network requests of its own; the day and place of photos, the text of downloads the person adds, notes and homes stay on the phone; and it has no analytics, ads or crash reports. If anything that sends data is ever added, these answers have to change first.

## Photo and video permissions declaration

Play Console asks why the app needs `READ_MEDIA_IMAGES` instead of the Android photo picker. Paste:

> Lifekeeper builds a timeline of a person's life from their photo library: for every photo it reads the date it was taken and, with the media location permission, where. From those it shows where the person was each month, where they lived and their trips, and on each later opening it adds the photos taken since. This needs read access to the whole library, kept over time. The Android photo picker gives one-time access to photos picked by hand, which can't show a life from a library of thousands of photos or notice new ones. Photos are never copied, uploaded or changed; only each photo's date and place are kept, on the device. If the person allows only selected photos, Lifekeeper works with those.

# Testing before going public

A personal account made after November 13, 2023 can publish only after a closed test: at least 12 people opted in for 14 days in a row.

1. Testing → Closed testing → Create track. Upload the `.aab` from a GitHub release (android-v and the version).
2. Testers: add their Gmail addresses (each needs an Android phone with that Google account), or a Google Group. Copy the opt-in link and send it to them.
3. Each tester opens the link, taps "Become a tester", then installs Lifekeeper from Google Play. They should keep it installed for the 14 days.
4. After 14 days with 12 or more testers: Dashboard → Apply for production. Google says the review usually takes 7 days or less.

What to send testers:

> I'm testing my app, Lifekeeper, on Google Play before it goes public, and Google asks for 12 people to keep it for 14 days. Could you join? Open this link on your Android phone, tap "Become a tester", then install Lifekeeper from Google Play: [link]. It reads only your photos' dates and places, and nothing leaves your phone. To look around without your own photos, tap "Look around a made-up life first".
