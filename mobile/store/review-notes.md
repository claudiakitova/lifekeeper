# For App Review, and App Store Connect's questions

## Notes for App Review

Paste into App Store Connect → the version → App Review Information → Notes.

> Selfkeeper works entirely on the device. It has no account or sign-in and doesn't use the internet. The only network use is optional: Selfkeeper for Windows or Mac can send the person's own file to the app over their home Wi-Fi (Send to my phone). The app then downloads it from the computer's local address, after the person taps Add it.
>
> To review it without personal data, tap "Look around a made-up life first" on the first screen. It shows a made-up person's years, trips, chats, posts and music (her photos are shown as colored tiles).
>
> "Start with my photos" asks for photo library access. The app reads only each photo's creation date and location, to show where the person was each month, where they lived and their trips. Photos are never uploaded, copied or changed.
>
> "Add chats, posts and music" links to services' own data-download pages (for example takeout.google.com) or opens their apps (WhatsApp, Google Maps). The app doesn't sign in to them. "Add files" opens the system file picker; the app reads only the files the person picks, on the device, and keeps their text parts in its own storage.

No demo account is needed: there is no sign-in.

## App Privacy

App Store Connect → App Privacy → "Do you or your third-party partners collect data from this app?" → **No, we do not collect data from this app.** The label then reads "Data Not Collected".

That's accurate because:
- the app makes no network requests of its own, except downloading the person's own file from their own computer on their home Wi-Fi when they ask (nothing is sent from the phone);
- the day and place of photos, the text of downloads the person adds, notes and homes are stored only on the device;
- it includes no analytics, ads or crash-reporting code.

If you ever add crash reports or anything else that sends data, these answers have to change first.

## Export compliance

Already answered in the app (`usesNonExemptEncryption: false` in `app.json`): the app uses no encryption of its own.

## Age rating

Answer "None" or "No" to every question. The rating is 4+.

