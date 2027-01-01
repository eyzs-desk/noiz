import './global.css';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  SEED_FOLDERS,
  type MeetingFolder,
  type MeetingRecord,
} from '@noiz/shared';
import { SplashScreen } from './src/screens/SplashScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { RecordingScreen } from './src/screens/RecordingScreen';
import { ChatsScreen } from './src/screens/ChatsScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { MobileFloatingNav, type MobileRoute } from './src/components/MobileFloatingNav';
import {
  computeFolderCounts,
  DEFAULT_SETTINGS,
  loadStore,
  saveStore,
  type NoizSettings,
} from './src/services/storage';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [route, setRoute] = useState<MobileRoute>('saved');
  const [folders, setFolders] = useState<MeetingFolder[]>(() =>
    SEED_FOLDERS.map((f) => ({ ...f, itemCount: 0 }))
  );
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [settings, setSettings] = useState<NoizSettings>(DEFAULT_SETTINGS);
  const [selectedFolderForRecord, setSelectedFolderForRecord] = useState<string>(
    SEED_FOLDERS[0].id
  );
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);

  useEffect(() => {
    loadStore().then((data) => {
      setFolders(data.folders);
      setMeetings(data.meetings);
      setSettings(data.settings);
      if (data.meetings.length > 0) setActiveMeetingId(data.meetings[0].id);
      if (data.folders.length > 0) setSelectedFolderForRecord(data.folders[0].id);
    });
  }, []);

  const persist = (
    nextFolders: MeetingFolder[],
    nextMeetings: MeetingRecord[],
    nextSettings: NoizSettings = settings
  ) => {
    const synced = computeFolderCounts(nextFolders, nextMeetings);
    setFolders(synced);
    setMeetings(nextMeetings);
    setSettings(nextSettings);
    saveStore({ folders: synced, meetings: nextMeetings, settings: nextSettings });
  };

  const handleCreateFolder = (folder: Omit<MeetingFolder, 'itemCount'>) => {
    persist([...folders, { ...folder, itemCount: 0 }], meetings);
  };

  const handleRenameFolder = (id: string, name: string) => {
    persist(
      folders.map((f) =>
        f.id === id ? { ...f, name, badgeInitials: name.slice(0, 2).toUpperCase() } : f
      ),
      meetings
    );
  };

  const handleDeleteFolder = (id: string) => {
    if (folders.length <= 1) return;
    const remaining = folders.filter((f) => f.id !== id);
    const fallbackId = remaining[0].id;
    const moved = meetings.map((m) => (m.folderId === id ? { ...m, folderId: fallbackId } : m));
    persist(remaining, moved);
  };

  const handleAddMeeting = (meeting: MeetingRecord) => {
    persist(folders, [meeting, ...meetings]);
    setActiveMeetingId(meeting.id);
    setRoute('result');
  };

  const handleUpdateMeeting = (updated: MeetingRecord) => {
    persist(
      folders,
      meetings.map((m) => (m.id === updated.id ? updated : m))
    );
  };

  const handleDeleteMeeting = (id: string) => {
    const remaining = meetings.filter((m) => m.id !== id);
    persist(folders, remaining);
    setActiveMeetingId(remaining[0]?.id ?? null);
    if (remaining.length === 0) setRoute('saved');
  };

  const activeMeeting = meetings.find((m) => m.id === activeMeetingId) ?? meetings[0] ?? null;

  if (showSplash) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SplashScreen onEnter={() => setShowSplash(false)} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={route === 'home' || route === 'record' ? 'light' : 'dark'} />
      {route === 'home' && <HomeScreen onNavigate={setRoute} />}
      {route === 'saved' && (
        <SavedScreen
          folders={folders}
          meetings={meetings}
          onCreateFolder={handleCreateFolder}
          onRenameFolder={handleRenameFolder}
          onDeleteFolder={handleDeleteFolder}
          onOpenMeeting={(m) => {
            setActiveMeetingId(m.id);
            setRoute('result');
          }}
          onDeleteMeeting={handleDeleteMeeting}
          onRecordIntoFolder={(fid) => {
            setSelectedFolderForRecord(fid);
            setRoute('record');
          }}
        />
      )}
      {route === 'chats' && <ChatsScreen onNavigate={setRoute} />}
      {route === 'record' && (
        <RecordingScreen
          folders={folders}
          defaultFolderId={selectedFolderForRecord}
          settings={settings}
          onSaveSettings={(next) => persist(folders, meetings, next)}
          onProcessed={handleAddMeeting}
        />
      )}
      {route === 'result' && (
        <ResultScreen
          meeting={activeMeeting}
          folders={folders}
          settings={settings}
          onSaveSettings={(next) => persist(folders, meetings, next)}
          onUpdateMeeting={handleUpdateMeeting}
          onDeleteMeeting={handleDeleteMeeting}
          onStartRecord={() => setRoute('record')}
        />
      )}

      <MobileFloatingNav active={route} onNavigate={setRoute} />
    </SafeAreaProvider>
  );
}
