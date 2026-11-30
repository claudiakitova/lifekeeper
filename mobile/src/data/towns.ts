// The list of towns that names places (GeoNames, every place with more than 15,000 people), shipped inside the app.

import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { gunzipSync, strFromU8 } from 'fflate';
import { Platform } from 'react-native';

import { Towns } from '../core/places.ts';

let loaded: Promise<Towns> | null = null;

export function loadTowns(): Promise<Towns> {
  if (!loaded) {
    loaded = (async () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro bundles assets only through require()
      const asset = Asset.fromModule(require('../../assets/towns.tsv.gz'));
      await asset.downloadAsync();
      const bytes =
        Platform.OS === 'web'
          ? new Uint8Array(await (await fetch(asset.uri)).arrayBuffer())
          : await new File(asset.localUri ?? asset.uri).bytes();
      return new Towns(strFromU8(gunzipSync(bytes)));
    })();
    loaded.catch(() => {
      loaded = null; // try again next time
    });
  }
  return loaded;
}
