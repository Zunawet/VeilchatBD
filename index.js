// App entry: expo-router + the headless task that keeps calls ringing in the background (Android).
import 'expo-router/entry';

import { registerKeepAlive } from './src/calls/keepAlive';

registerKeepAlive();
