// The tab bar: the five places in Selfkeeper, always at the bottom. Before there's a life to show, the first screen
// or the photo reading takes the whole screen instead.

import { NativeTabs } from 'expo-router/native-tabs';

import { useLife } from '../../ui/LifeContext';
import { Loading, Reading, Welcome } from '../../ui/start';
import { useColors } from '../../ui/theme';

export default function TabsLayout() {
  const { mode } = useLife();
  const c = useColors();
  if (mode === 'loading') return <Loading />;
  if (mode === 'welcome') return <Welcome />;
  if (mode === 'reading') return <Reading />;
  return (
    <NativeTabs
      tintColor={c.accent}
      iconColor={{ default: c.soft, selected: c.accent }}
      labelStyle={{ default: { color: c.soft }, selected: { color: c.accent } }}
      backgroundColor={c.card}
      indicatorColor={c.accentSoft}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="auto_stories" />
        <NativeTabs.Trigger.Label>My life</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="now">
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="wb_sunny" />
        <NativeTabs.Trigger.Label>Now</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="people">
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
        <NativeTabs.Trigger.Label>People</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="places">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>Places</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="data">
        <NativeTabs.Trigger.Icon sf={{ default: 'archivebox', selected: 'archivebox.fill' }} md="inventory_2" />
        <NativeTabs.Trigger.Label>My data</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
