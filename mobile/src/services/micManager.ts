import { Audio } from 'expo-av';
import { NoizSpeech } from './nativeSpeech';

// Module-level singleton guarantees only ONE Audio.Recording can ever exist on Android,
// preventing "Only one Recording object can be prepared at a given time" / mic lock bugs on recording #2+.
let currentRec: Audio.Recording | null = null;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function releaseAllMicResources(): Promise<void> {
  try {
    await NoizSpeech.stop();
  } catch {
    // ignore
  }

  if (currentRec) {
    const rec = currentRec;
    currentRec = null;
    try {
      const status = await rec.getStatusAsync();
      if (status.canRecord || status.isRecording) {
        await rec.stopAndUnloadAsync();
      } else if (!status.isDoneRecording) {
        await rec.stopAndUnloadAsync();
      }
    } catch {
      try {
        await rec.stopAndUnloadAsync();
      } catch {
        // already unloaded
      }
    }
  }

  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    });
  } catch {
    // ignore
  }
}

export async function startSafeAudioRecording(): Promise<Audio.Recording> {
  await releaseAllMicResources();
  await sleep(220);

  const attempt = async () => {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
    const { recording } = await Audio.Recording.createAsync({
      ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
      isMeteringEnabled: true,
    });
    currentRec = recording;
    return recording;
  };

  try {
    return await attempt();
  } catch (firstErr) {
    // One clean retry after releasing stale HAL lock on OEM Android devices
    await releaseAllMicResources();
    await sleep(420);
    try {
      return await attempt();
    } catch (secondErr) {
      const msg =
        secondErr instanceof Error
          ? secondErr.message
          : firstErr instanceof Error
          ? firstErr.message
          : 'Mikrofon sedang dipakai aplikasi lain.';
      throw new Error(msg);
    }
  }
}

export async function stopSafeAudioRecording(): Promise<string | null> {
  const rec = currentRec;
  currentRec = null;
  let uri: string | null = null;
  if (rec) {
    try {
      await rec.stopAndUnloadAsync();
      uri = rec.getURI();
    } catch {
      try {
        uri = rec.getURI();
      } catch {
        uri = null;
      }
    }
  }
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    });
  } catch {
    // ignore
  }
  return uri;
}

export function getActiveRecording(): Audio.Recording | null {
  return currentRec;
}
