import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const KEY_A = 'item-a';
const KEY_B = 'item-b';
const VALUE_A = 'my-secret';

export default function App() {
  const [log, setLog] = useState<string[]>([]);
  const add = (line: string) => setLog((lines) => [...lines, `${lines.length + 1}. ${line}`]);

  const save = async (key: string, value: string) => {
    try {
      await SecureStore.setItemAsync(key, value);
      add(`saved ${key} = "${value}"`);
    } catch (e) {
      add(`save ${key} FAILED: ${String(e)}`);
    }
  };

  const read = async (key: string) => {
    try {
      const value = await SecureStore.getItemAsync(key);
      add(value === null ? `read ${key}: null` : `read ${key}: "${value}"`);
    } catch (e) {
      add(`read ${key} FAILED: ${String(e)}`);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>expo-secure-store</Text>
      <Text style={styles.subtitle}>
        {Platform.OS} {Platform.OS === 'android' ? `API ${Platform.Version}` : Platform.Version}
      </Text>

      <View style={styles.buttons}>
        <AppButton label="Save A" testID="save-a" onPress={() => save(KEY_A, VALUE_A)} />
        <AppButton label="Read A" testID="read-a" onPress={() => read(KEY_A)} />
        <AppButton label="Save B" testID="save-b" onPress={() => save(KEY_B, 'other')} />
      </View>

      <ScrollView style={styles.log} contentContainerStyle={styles.logContent}>
        {log.map((line) => (
          <Text key={line} style={styles.logLine} testID="log-line">
            {line}
          </Text>
        ))}
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
}

function AppButton(props: { label: string; testID: string; onPress: () => void }) {
  return (
    <Pressable style={styles.button} onPress={props.onPress} testID={props.testID}>
      <Text style={styles.buttonLabel}>{props.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingTop: 72,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 16,
    color: '#555',
    marginTop: 4,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
  },
  button: {
    flex: 1,
    backgroundColor: '#1a56db',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  log: {
    marginTop: 24,
  },
  logContent: {
    paddingBottom: 40,
  },
  logLine: {
    fontSize: 17,
    lineHeight: 26,
    fontFamily: Platform.OS === 'android' ? 'monospace' : 'Menlo',
  },
});
