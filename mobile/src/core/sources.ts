// The services people get their data from, with plain steps for a phone. The same steps as
// docs/download-your-data, written for someone holding an iPhone; `android` has the steps where Android differs.
// Menus move: if a step isn't there, the service's
// help page for "download your information" has the current way.

/** A button that takes you where the steps start. Its words say where: an app's name ("Open WhatsApp") only when it
 * opens that app, the web address ("Open instagram.com") when it opens a page in the browser. */
export type Opener = {
  /** the button's words */
  title: string;
  /** the page where you ask for your copy; for an app, the service's help, opened when the app isn't on the phone */
  url: string;
  /** a link into the service's app, tried first */
  app?: string;
  /** an Android settings screen, tried first */
  settings?: string;
};

export type Source = {
  id: string;
  name: string;
  /** what it adds to the timeline */
  gives: string;
  /** how long the copy takes, as the card says it: "Ready right away", "Can take up to a month" */
  wait: string;
  steps: string[];
  /** the steps on an Android phone, where they differ */
  android?: string[];
  /** where the steps start */
  open?: Opener;
  /** the same on an Android phone, where it differs */
  androidOpen?: Opener;
  /** takes days: listed after the quick ones */
  slow?: boolean;
  /** you make the file yourself on the spot: there's nothing to ask for */
  now?: boolean;
  /** only a computer can make this export */
  computer?: boolean;
  /** what Lifekeeper counts when it has read this service's download */
  reads: string[];
};

export const SOURCES: Source[] = [
  {
    id: 'google',
    reads: ['calendar events', 'YouTube videos watched', 'searches', 'Keep notes'],
    name: 'Google',
    gives: 'Calendar, YouTube, searches and more',
    wait: 'Ready in hours to a few days',
    slow: true,
    open: { title: 'Open takeout.google.com', url: 'https://takeout.google.com' },
    steps: [
      'Sign in, then press "Deselect all".',
      'Tick Calendar, My Activity and YouTube, and anything else you want to keep.',
      'Leave Google Photos out: Lifekeeper already reads your photos on this iPhone.',
      'Press "Next step", choose "Export once" and ".zip", then "Create export".',
      'Google emails you a link when it is ready.',
    ],
    android: [
      'Sign in, then press "Deselect all".',
      'Tick Calendar, My Activity and YouTube, and anything else you want to keep.',
      'Leave Google Photos out: Lifekeeper already reads your photos on this phone.',
      'Press "Next step", choose "Export once" and ".zip", then "Create export".',
      'Google emails you a link when it is ready.',
    ],
  },
  {
    id: 'instagram',
    reads: ['Instagram posts', 'Instagram chats', 'Instagram stories'],
    name: 'Instagram',
    gives: 'Your posts, stories and comments, with dates',
    wait: 'Ready in hours to a few days',
    slow: true,
    open: { title: 'Open instagram.com', url: 'https://accountscenter.instagram.com/info_and_permissions/dyi/' },
    steps: [
      'Choose "Download or transfer information", then your account.',
      'Choose "All available information", then "Download to device".',
      'Format: JSON. Date range: All time. Then "Create files".',
      'Instagram emails you when it is ready.',
    ],
  },
  {
    id: 'facebook',
    reads: ['Facebook posts', 'Messenger chats'],
    name: 'Facebook',
    gives: 'Your posts, check-ins and messages',
    wait: 'Ready in hours to a few days',
    slow: true,
    open: { title: 'Open facebook.com', url: 'https://accountscenter.facebook.com/info_and_permissions/dyi/' },
    steps: [
      'Choose "Download or transfer information", then your account.',
      'Choose "All available information", then "Download to device".',
      'Format: JSON. Date range: All time. Then "Create files".',
      'Facebook emails you when it is ready.',
    ],
  },
  {
    id: 'spotify',
    reads: ['songs played (Spotify)'],
    name: 'Spotify',
    gives: 'What you listened to, month by month',
    wait: 'Can take up to a month',
    slow: true,
    open: { title: 'Open spotify.com', url: 'https://www.spotify.com/account/privacy/' },
    steps: [
      'Sign in and find "Download your data".',
      'Tick "Extended streaming history" and press "Request data".',
      'Confirm in the email Spotify sends you. The download comes later.',
    ],
  },
  {
    id: 'netflix',
    reads: ['Netflix titles watched'],
    name: 'Netflix',
    gives: 'The series and films you watched',
    wait: 'Can take up to a month',
    slow: true,
    open: { title: 'Open netflix.com', url: 'https://www.netflix.com/account/getmyinfo' },
    steps: ['Sign in and press "Submit request".', 'Confirm in the email Netflix sends you. The download comes later.'],
  },
  {
    id: 'linkedin',
    reads: ['LinkedIn positions'],
    name: 'LinkedIn',
    gives: 'Your jobs and their dates',
    wait: 'Ready in about a day',
    slow: true,
    open: { title: 'Open linkedin.com', url: 'https://www.linkedin.com/mypreferences/d/download-my-data' },
    steps: [
      'Choose "Download larger data archive" and press "Request archive".',
      'LinkedIn emails you within a day.',
      'LinkedIn is the sales version of a career, so your own notes come first.',
    ],
  },
  {
    id: 'x',
    reads: ['X posts', 'retweets left out'],
    name: 'X (Twitter)',
    gives: 'Your posts, with dates',
    wait: 'Ready in a day or more',
    slow: true,
    open: { title: 'Open x.com', url: 'https://x.com/settings/download_your_data' },
    steps: ['Confirm your password and press "Request archive".', 'X tells you when it is ready.'],
  },
  {
    id: 'whatsapp',
    reads: ['WhatsApp chats'],
    name: 'WhatsApp',
    gives: 'Who you talked to, and when',
    wait: 'Ready right away',
    now: true,
    // an iPhone opens WhatsApp for any whatsapp:// link; Android answers only whatsapp://send, which starts by picking a chat
    open: { title: 'Open WhatsApp', app: 'whatsapp://', url: 'https://faq.whatsapp.com/1180414079177245/?cms_platform=iphone' },
    androidOpen: { title: 'Open WhatsApp', app: 'whatsapp://send', url: 'https://faq.whatsapp.com/1180414079177245/?cms_platform=android' },
    steps: [
      'Open a chat and tap the name at the top.',
      'Tap "Export Chat", then "Without Media".',
      'Choose "Save to Files", then add it here. Do this for each chat that matters to you.',
    ],
    android: [
      'Open a chat, tap ⋮ at the top right, then "More" and "Export chat".',
      'Choose "Without media".',
      'In the list that opens, choose Drive or Files to save it, then add it here. Do this for each chat that matters to you.',
    ],
  },
  {
    id: 'timeline',
    reads: ['location history files'],
    name: 'Google Maps Timeline',
    gives: 'The places you visited, day by day',
    wait: 'Ready right away',
    now: true,
    // Google's own steps: support.google.com/maps/answer/6258979
    open: {
      title: 'Open Google Maps',
      app: 'comgooglemaps://',
      url: 'https://support.google.com/maps/answer/6258979?co=GENIE.Platform%3DiOS&hl=en',
    },
    androidOpen: {
      title: 'Open Location settings',
      settings: 'android.settings.LOCATION_SOURCE_SETTINGS',
      url: 'https://support.google.com/maps/answer/6258979?co=GENIE.Platform%3DAndroid&hl=en',
    },
    steps: [
      'In Google Maps, tap your picture, then "Settings" and "Location & Privacy".',
      'Tap "Export Timeline data", then "Save to Files".',
      // a non-breaking hyphen, so the file's name never splits across two lines
      'Add the file here. It is called location‑history.json.',
    ],
    android: [
      'In Location settings, tap "Location services", then "Timeline".',
      'Tap "Export Timeline data" and "Continue", choose where to save it, then "Save".',
      'Then add it here.',
    ],
  },
  {
    id: 'chatgpt',
    reads: ['AI chats'],
    name: 'ChatGPT',
    gives: 'What you asked about, with dates',
    wait: 'Ready in minutes',
    open: { title: 'Open chatgpt.com', url: 'https://chatgpt.com/#settings/DataControls' },
    steps: ['Open Settings, then "Data controls".', 'Press "Export data" and confirm.', 'The link arrives by email.'],
  },
  {
    id: 'goodreads',
    reads: ['books read'],
    name: 'Goodreads',
    gives: 'The books you read',
    wait: 'Ready in minutes',
    now: true,
    open: { title: 'Open goodreads.com', url: 'https://www.goodreads.com/review/import' },
    steps: ['Press "Export Library".', 'Download the file when the link appears.'],
  },
  {
    id: 'telegram',
    reads: ['Telegram chats'],
    name: 'Telegram',
    gives: 'Who you talked to, and when',
    wait: 'Ready in an hour or so',
    computer: true,
    open: { title: 'Open desktop.telegram.org', url: 'https://desktop.telegram.org' },
    steps: [
      'Telegram exports only from its computer app, Telegram Desktop.',
      'There: Settings → Advanced → Export Telegram data, format "Machine-readable JSON".',
      'Send result.json to this iPhone (AirDrop or iCloud Drive) and add it here.',
    ],
    android: [
      'Telegram exports only from its computer app, Telegram Desktop.',
      'There: Settings → Advanced → Export Telegram data, format "Machine-readable JSON".',
      'Send result.json to this phone (Google Drive, or a cable) and add it here.',
    ],
  },
];

export type SourceState = { status: 'asked' | 'have' | 'skip'; on: string };
