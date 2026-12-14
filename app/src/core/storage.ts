import AsyncStorage from '@react-native-async-storage/async-storage';

/* The website keeps its settings in localStorage and reads them synchronously. This gives the app the same calls:
   everything under the chordVoicer prefix is read into memory once at start, and writes go to memory first and to disk behind. */
const mem: Record<string, string> = {};

export async function loadStorage(): Promise<void> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith('chordVoicer'));
    const pairs = await AsyncStorage.multiGet(keys);
    pairs.forEach(([k, v]) => { if (v != null) mem[k] = v; });
  } catch (e) {}
}

export const localStorage = {
  getItem(k: string): string | null { return k in mem ? mem[k] : null; },
  setItem(k: string, v: string) { mem[k] = String(v); AsyncStorage.setItem(k, mem[k]).catch(() => {}); },
  removeItem(k: string) { delete mem[k]; AsyncStorage.removeItem(k).catch(() => {}); },
};
