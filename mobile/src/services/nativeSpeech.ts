import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

interface NoizSpeechNative {
  isAvailable(): Promise<boolean>;
  startListening(lang: string): Promise<boolean>;
  stopListening(): Promise<boolean>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const nativeMod =
  Platform.OS === 'android'
    ? (NativeModules.NoizSpeech as NoizSpeechNative | undefined)
    : undefined;

const emitter = nativeMod ? new NativeEventEmitter(nativeMod) : null;

export const NoizSpeech = {
  isSupported(): boolean {
    return Boolean(nativeMod);
  },

  async isAvailable(): Promise<boolean> {
    if (!nativeMod) return false;
    try {
      return await nativeMod.isAvailable();
    } catch {
      return false;
    }
  },

  async start(lang: 'id-ID' | 'jv-ID' = 'id-ID'): Promise<boolean> {
    if (!nativeMod) return false;
    return await nativeMod.startListening(lang);
  },

  async stop(): Promise<boolean> {
    if (!nativeMod) return false;
    return await nativeMod.stopListening();
  },

  onPartial(cb: (payload: { text: string }) => void) {
    return emitter?.addListener('noizSpeechPartial', cb) ?? { remove: () => {} };
  },

  onFinal(cb: (payload: { text: string; pauseMs?: number }) => void) {
    return emitter?.addListener('noizSpeechFinal', cb) ?? { remove: () => {} };
  },

  onRms(cb: (payload: { rms: number }) => void) {
    return emitter?.addListener('noizSpeechRms', cb) ?? { remove: () => {} };
  },

  onStatus(cb: (payload: { status: 'listening' | 'stopped' | 'restarting' }) => void) {
    return emitter?.addListener('noizSpeechStatus', cb) ?? { remove: () => {} };
  },

  onError(cb: (payload: { code: number; message: string }) => void) {
    return emitter?.addListener('noizSpeechError', cb) ?? { remove: () => {} };
  },
};
