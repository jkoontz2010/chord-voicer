/* MIDI in. On the iPad this is the app's own native module (modules/coremidi), which listens to CoreMIDI:
   a piano on a USB cable or adapter, or a Bluetooth MIDI keyboard paired from the Bluetooth MIDI button. */
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

const Native: any = Platform.OS === 'ios' ? requireOptionalNativeModule('CoreMidi') : null;
/* only when the app's screens are opened in a desktop browser during development */
const webMidi = () => Platform.OS === 'web' && typeof navigator !== 'undefined' && !!(navigator as any).requestMIDIAccess;

export const supported = () => !!Native || webMidi();
export const hasBluetooth = () => !!Native;

let subs: any[] = [];
export async function start(onMessage: (bytes: number[]) => void, onInputs: (names: string[]) => void): Promise<string[]> {
  if (Native) {
    subs.forEach(s => s.remove()); subs = [];
    subs.push(Native.addListener('onMidiMessage', (e: { data: number[] }) => onMessage(e.data)));
    subs.push(Native.addListener('onDevicesChanged', (e: { inputs: string[] }) => onInputs(e.inputs || [])));
    return Native.start();
  }
  if (webMidi()) {
    const access = await (navigator as any).requestMIDIAccess();
    const hook = () => { const names: string[] = []; access.inputs.forEach((inp: any) => { inp.onmidimessage = (e: any) => onMessage(Array.from(e.data)); if (inp.state !== 'disconnected') names.push(inp.name || 'MIDI device'); }); return names; };
    access.onstatechange = () => onInputs(hook());
    return hook();
  }
  return [];
}
export async function showBluetooth(): Promise<void> { if (Native) await Native.showBluetoothPicker(); }
