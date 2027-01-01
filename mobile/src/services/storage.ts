import * as FileSystem from 'expo-file-system';
import type { MeetingFolder, MeetingRecord } from '@noiz/shared';

export interface NoizSettings {
  geminiApiKey: string;
  geminiModel: string;
  groqApiKey: string;
  apiBaseUrl: string;
  defaultLang: 'id-ID' | 'jv-ID';
  autoSpeakerSwitch: boolean;
}

export interface NoizStoreData {
  folders: MeetingFolder[];
  meetings: MeetingRecord[];
  settings: NoizSettings;
}

const OLD_STORE_PATH = `${FileSystem.documentDirectory}noiz-store-v2.json`;
const STORE_PATH = `${FileSystem.documentDirectory}noiz-store-v3.json`;

export const DEFAULT_SETTINGS: NoizSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  groqApiKey: '',
  apiBaseUrl: '',
  defaultLang: 'id-ID',
  autoSpeakerSwitch: true,
};

export function computeFolderCounts(
  folders: MeetingFolder[],
  meetings: MeetingRecord[]
): MeetingFolder[] {
  const counts: Record<string, number> = {};
  for (const m of meetings) {
    if (m.folderId) {
      counts[m.folderId] = (counts[m.folderId] ?? 0) + 1;
    }
  }
  return folders.map((f) => ({
    ...f,
    itemCount: counts[f.id] ?? 0,
  }));
}

export async function loadStore(): Promise<NoizStoreData> {
  try {
    const info = await FileSystem.getInfoAsync(STORE_PATH);
    if (!info.exists) {
      // Fresh v3 store starts EMPTY (no cluttered pre-made folders!),
      // while politely migrating any saved API keys from v2 so user doesn't have to re-paste them.
      let migratedSettings: NoizSettings = { ...DEFAULT_SETTINGS };
      try {
        const oldInfo = await FileSystem.getInfoAsync(OLD_STORE_PATH);
        if (oldInfo.exists) {
          const oldRaw = await FileSystem.readAsStringAsync(OLD_STORE_PATH);
          const oldParsed = JSON.parse(oldRaw) as Partial<NoizStoreData>;
          if (oldParsed.settings) {
            migratedSettings = {
              ...DEFAULT_SETTINGS,
              ...oldParsed.settings,
            };
          }
        }
      } catch {
        // ignore migration error
      }

      const fresh: NoizStoreData = {
        folders: [],
        meetings: [],
        settings: migratedSettings,
      };
      await saveStore(fresh);
      return fresh;
    }

    const raw = await FileSystem.readAsStringAsync(STORE_PATH);
    const parsed = JSON.parse(raw) as Partial<NoizStoreData>;
    const folders = Array.isArray(parsed.folders) ? parsed.folders : [];
    const meetings = Array.isArray(parsed.meetings) ? parsed.meetings : [];
    const settings: NoizSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    };
    return {
      folders: computeFolderCounts(folders, meetings),
      meetings,
      settings,
    };
  } catch {
    return {
      folders: [],
      meetings: [],
      settings: DEFAULT_SETTINGS,
    };
  }
}

export async function saveStore(data: NoizStoreData): Promise<void> {
  try {
    const normalized: NoizStoreData = {
      ...data,
      folders: computeFolderCounts(data.folders, data.meetings),
    };
    await FileSystem.writeAsStringAsync(STORE_PATH, JSON.stringify(normalized));
  } catch {
    // non-fatal disk write guard
  }
}
