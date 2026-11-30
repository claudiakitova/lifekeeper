// A note of one's own: a moment in your words, dated by a year, a month or a day. Notes come first in every month,
// and a note on a day inside a trip describes the trip. They are the phone's my_events.csv.

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { noteDate, SHORT } from '../core/dates.ts';
import { Button, Chip, Screen, T } from '../ui/kit';
import { newId, useLife } from '../ui/LifeContext';
import { useColors } from '../ui/theme';

export default function NoteEditor() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const { notes, saveNote, deleteNote } = useLife();
  const c = useColors();
  const existing = notes.find((n) => n.id === params.id);
  const start = existing?.date ?? params.date ?? '';
  const [year, setYear] = useState(start.slice(0, 4) || String(new Date().getFullYear()));
  const [month, setMonth] = useState(start.length >= 7 ? String(Number(start.slice(5, 7))) : '');
  const [day, setDay] = useState(start.length === 10 ? String(Number(start.slice(8, 10))) : '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [text, setText] = useState(existing?.note ?? '');
  const [problem, setProblem] = useState('');

  const field = [styles.field, { backgroundColor: c.field, color: c.ink }];

  const done = () => {
    const date = noteDate(year, month, day);
    if (!date) {
      setProblem(month ? 'That day isn’t in that month. Check the year, month and day.' : 'Write the year with four digits, like 2019.');
      return;
    }
    if (!title.trim()) {
      setProblem('Write what happened, in a few words.');
      return;
    }
    saveNote({ id: existing?.id ?? newId(), date, title: title.trim(), note: text.trim() });
    router.back();
  };

  const remove = () =>
    Alert.alert('Delete this note?', existing?.title, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (existing) deleteNote(existing.id);
          router.back();
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: existing ? 'Change a note' : 'A note of my own' }} />
      <Screen padTop={false}>
        <T kind="small" soft>
          What happened, in your words: a move, a job, a person, a birth, a loss. Your notes come first in each month.
        </T>
        <T kind="subheading">What happened</T>
        <TextInput
          style={field}
          value={title}
          onChangeText={setTitle}
          placeholder="Met Leo"
          placeholderTextColor={c.faint}
          returnKeyType="next"
          accessibilityLabel="What happened"
        />
        <TextInput
          style={[field, { minHeight: 80, textAlignVertical: 'top' }]}
          value={text}
          onChangeText={setText}
          placeholder="More about it, if you like"
          placeholderTextColor={c.faint}
          multiline
          accessibilityLabel="More about it"
        />
        <T kind="subheading">When</T>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <TextInput
            style={[field, { width: 100 }]}
            value={year}
            onChangeText={(v) => setYear(v.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            placeholder="Year"
            placeholderTextColor={c.faint}
            accessibilityLabel="Year"
          />
          {month ? (
            <TextInput
              style={[field, { width: 80 }]}
              value={day}
              onChangeText={(v) => setDay(v.replace(/\D/g, '').slice(0, 2))}
              keyboardType="number-pad"
              placeholder="Day"
              placeholderTextColor={c.faint}
              accessibilityLabel="Day of the month"
            />
          ) : null}
          <T kind="tiny" soft style={{ flex: 1 }}>
            {month ? 'The day can stay empty.' : 'Pick a month if you know it.'}
          </T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip title="Don't know" on={!month} onPress={() => (setMonth(''), setDay(''))} />
          {SHORT.map((name, i) => (
            <Chip key={name} title={name} on={month === String(i + 1)} onPress={() => setMonth(String(i + 1))} />
          ))}
        </View>
        {problem ? <T kind="small" style={{ color: c.bad }}>{problem}</T> : null}
        <Button title="Save" onPress={done} />
        {existing ? <Button title="Delete this note" kind="quiet" onPress={remove} /> : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  field: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 17 },
});
