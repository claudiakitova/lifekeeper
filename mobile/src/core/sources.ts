// The services people get their data from, with plain steps for a phone. The same steps as
// docs/download-your-data, written for someone holding an iPhone; `android` has the steps where Android differs.
// Menus move: if a step isn't there, the service's
// help page for "download your information" has the current way.

export type Source = {
  id: string;
  name: string;
  /** what it adds to the timeline */
  gives: string;
  /** how long until the download is ready */
  wait: string;
  steps: string[];
  /** the steps on an Android phone, where they differ */
  android?: string[];
  url?: string;
  /** takes days: listed after the quick ones */
  slow?: boolean;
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
    wait: 'hours to a few days',
    slow: true,
    url: 'https://takeout.google.com',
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
    wait: 'hours to a few days',
    slow: true,
    url: 'https://accountscenter.instagram.com/info_and_permissions/dyi/',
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
    wait: 'hours to a few days',
    slow: true,
    url: 'https://accountscenter.facebook.com/info_and_permissions/dyi/',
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
    wait: 'up to a month',
    slow: true,
    url: 'https://www.spotify.com/account/privacy/',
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
    wait: 'up to a month',
    slow: true,
    url: 'https://www.netflix.com/account/getmyinfo',
    steps: ['Sign in and press "Submit request".', 'Confirm in the email Netflix sends you. The download comes later.'],
  },
  {
    id: 'linkedin',
    reads: ['LinkedIn positions'],
    name: 'LinkedIn',
    gives: 'Your jobs and their dates',
    wait: 'about a day',
    slow: true,
    url: 'https://www.linkedin.com/mypreferences/d/download-my-data',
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
    wait: 'a day or more',
    slow: true,
    url: 'https://x.com/settings/download_your_data',
    steps: ['Confirm your password and press "Request archive".', 'X tells you when it is ready.'],
  },
  {
    id: 'whatsapp',
    reads: ['WhatsApp chats'],
    name: 'WhatsApp',
    gives: 'Who you talked to, and when',
    wait: 'right away',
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
    wait: 'right away',
    steps: [
      'Open the Google Maps app and tap your picture.',
      'Open "Your Timeline", then look for "Export" in its settings.',
      'Save the file to Files, then add it here.',
    ],
    android: [
      "Open your phone's Settings, then Location → Location services → Timeline.",
      'Choose "Export Timeline data" and save the file.',
      'Then add it here.',
    ],
  },
  {
    id: 'chatgpt',
    reads: ['AI chats'],
    name: 'ChatGPT',
    gives: 'What you asked about, with dates',
    wait: 'minutes',
    url: 'https://chatgpt.com',
    steps: ['Open Settings, then "Data controls".', 'Press "Export data" and confirm.', 'The link arrives by email.'],
  },
  {
    id: 'goodreads',
    reads: ['books read'],
    name: 'Goodreads',
    gives: 'The books you read',
    wait: 'minutes',
    url: 'https://www.goodreads.com/review/import',
    steps: ['Press "Export Library".', 'Download the file when the link appears.'],
  },
  {
    id: 'telegram',
    reads: ['Telegram chats'],
    name: 'Telegram',
    gives: 'Who you talked to, and when',
    wait: 'an hour or so',
    computer: true,
    url: 'https://desktop.telegram.org',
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
