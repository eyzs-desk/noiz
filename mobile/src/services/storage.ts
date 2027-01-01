import * as FileSystem from 'expo-file-system';
import { SEED_FOLDERS, type MeetingFolder, type MeetingRecord } from '@noiz/shared';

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

const STORE_PATH = `${FileSystem.documentDirectory}noiz-store-v2.json`;

export const DEFAULT_SETTINGS: NoizSettings = {
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  groqApiKey: '',
  apiBaseUrl: '',
  defaultLang: 'id-ID',
  autoSpeakerSwitch: true,
};

// Initial folders start with itemCount = 0 — counts are ALWAYS computed from real saved meetings!
function makeInitialFolders(): MeetingFolder[] {
  return SEED_FOLDERS.map((f) => ({ ...f, itemCount: 0 }));
}

export function computeFolderCounts(
  folders: MeetingFolder[],
  meetings: MeetingRecord[]
): MeetingFolder[] {
  const counts: Record<string, number> = {};
  for (const m of meetings) {
    counts[m.folderId] = (counts[m.folderId] ?? 0) + 1;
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
      const fresh: NoizStoreData = {
        folders: makeInitialFolders(),
        meetings: [],
        settings: DEFAULT_SETTINGS,
      };
      await saveStore(fresh);
      return fresh;
    }
    const raw = await FileSystem.readAsStringAsync(STORE_PATH);
    const parsed = JSON.parse(raw) as Partial<NoizStoreData>;
    const folders = Array.isArray(parsed.folders) && parsed.folders.length > 0
      ? parsed.folders
      : makeInitialFolders();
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
      folders: makeInitialFolders(),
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
