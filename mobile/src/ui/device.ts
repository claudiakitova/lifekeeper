// How the screens name the phone they run on: "iPhone" on an iPhone, "phone" on Android.
import { Platform } from 'react-native';

export const android = Platform.OS === 'android';
export const PHONE = android ? 'phone' : 'iPhone';
