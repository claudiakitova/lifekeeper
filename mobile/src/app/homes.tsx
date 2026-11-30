// Where I lived: Lifekeeper's guess from the photos, and what you say, which wins (the phone's my_homes.csv).

import { useState } from 'react';
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { noteDate, SHORT, when } from '../core/dates.ts';
import { homeRuns } from '../core/life.ts';
import { Button, Card, Chip, Screen, T } from '../ui/kit';
import { newId, useLife } from '../ui/LifeContext';
import { useColors } from '../ui/theme';

function period(from: string, until: string): string {
  const a = when(from);
  const b = until ? when(until) : 'now';
  return a === b ? a : `${a} – ${b}`;
}

export default function Homes() {
  const { life, homes, saveHome, deleteHome } = useLife();
  const c = useColors();
  const [adding, setAdding] = useState(false);
  const [place, setPlace] = useState('');
  const [fromYear, setFromYear] = useState('');
  const [fromMonth, setFromMonth] = useState('');
  const [untilYear, setUntilYear] = useState('');
  const [untilMonth, setUntilMonth] = useState('');
  const [problem, setProblem] = useState('');
  const runs = life ? homeRuns(life.homes) : [];
  const field = [styles.field, { backgroundColor: c.field, color: c.ink }];

  const add = () => {
    const from = noteDate(fromYear, fromMonth, '');
    const until = untilYear ? noteDate(untilYear, untilMonth, '') : '';
    if (!place.trim()) return setProblem('Write the town, as the timeline shows it.');
    if (!from) return setProblem('Write the year you moved there, like 2015.');
    if (until === null) return setProblem('Write the year you left with four digits, or leave it empty.');
    if (until && (until.length === 4 ? `${until}-12` : until) < (from.length === 4 ? `${from}-01` : from)) {
      return setProblem('You left before you moved there. Check the years.');
    }
    saveHome({ id: newId(), place: place.trim(), from, until });
    setAdding(false);
    setPlace('');
    setFromYear('');
    setFromMonth('');
    setUntilYear('');
    setUntilMonth('');
    setProblem('');
  };

  return (
    <Screen padTop={false}>
      <T soft>
        Lifekeeper guesses home from the town your photos were taken in across the most months. Days elsewhere become
        trips. If it guessed wrong, say where you lived: that always wins.
      </T>

      {homes.length ? (
        <Card>
          <T kind="subheading">What I said</T>
          {[...homes].sort((a, b) => (a.from < b.from ? -1 : 1)).map((home) => (
            <View key={home.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T style={{ flex: 1 }}>
                {home.place}
                <T kind="small" soft>{`  ${period(home.from, home.until)}`}</T>
              </T>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${home.place}`}
                hitSlop={10}
                onPress={() =>
                  Alert.alert(`Remove ${home.place}?`, 'Lifekeeper will guess this time from your photos again.', [
                    { text: 'Keep it', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => deleteHome(home.id) },
                  ])
                }
              >
                <T kind="small" soft style={{ textDecorationLine: 'underline' }}>
                  remove
                </T>
              </Pressable>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <T kind="subheading">{homes.length ? 'Home, all together' : 'Lifekeeper’s guess'}</T>
        {runs.length ? (
          runs.map((run) => (
            <T key={`${run.place}${run.from}`}>
              {run.place}
              <T kind="small" soft>{`  ${period(run.from, run.until)}`}</T>
            </T>
          ))
        ) : (
          <T kind="small" soft>
            No guess yet: it needs photos with places.
          </T>
        )}
      </Card>

      {adding ? (
        <Card>
          <T kind="subheading">Where did you live?</T>
          <TextInput
            style={field}
            value={place}
            onChangeText={setPlace}
            placeholder="Town"
            placeholderTextColor={c.faint}
            accessibilityLabel="Town"
            autoCapitalize="words"
          />
          {life?.towns.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {life.towns.slice(0, 8).map((town) => (
                <Chip key={town} title={town} on={place === town} onPress={() => setPlace(town)} />
              ))}
            </View>
          ) : null}
          <T kind="small" soft>From</T>
          <YearMonth year={fromYear} month={fromMonth} setYear={setFromYear} setMonth={setFromMonth} />
          <T kind="small" soft>Until (empty if you still live there)</T>
          <YearMonth year={untilYear} month={untilMonth} setYear={setUntilYear} setMonth={setUntilMonth} />
          {problem ? <T kind="small" style={{ color: c.bad }}>{problem}</T> : null}
          <Button title="Save" onPress={add} />
          <Button title="Cancel" kind="quiet" onPress={() => (setAdding(false), setProblem(''))} />
        </Card>
      ) : (
        <Button title="Say where I lived" kind="plain" onPress={() => setAdding(true)} />
      )}
    </Screen>
  );
}

function YearMonth({
  year,
  month,
  setYear,
  setMonth,
}: {
  year: string;
  month: string;
  setYear: (v: string) => void;
  setMonth: (v: string) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      <TextInput
        style={[styles.field, { backgroundColor: c.field, color: c.ink, width: 100 }]}
        value={year}
        onChangeText={(v) => setYear(v.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        placeholder="Year"
        placeholderTextColor={c.faint}
        accessibilityLabel="Year"
      />
      {year.length === 4 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip title="Any month" on={!month} onPress={() => setMonth('')} />
          {SHORT.map((name, i) => (
            <Chip key={name} title={name} on={month === String(i + 1)} onPress={() => setMonth(String(i + 1))} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 17 },
});

