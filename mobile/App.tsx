import './global.css';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { MeetingFolder, MeetingRecord } from '@noiz/shared';
import { SplashScreen } from './src/screens/SplashScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { RecordingScreen } from './src/screens/RecordingScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { MobileFloatingNav, type MobileRoute } from './src/components/MobileFloatingNav';
import { releaseAllMicResources } from './src/services/micManager';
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
  const [folders, setFolders] = useState<MeetingFolder[]>([]);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [settings, setSettings] = useState<NoizSettings>(DEFAULT_SETTINGS);
  const [selectedFolderForRecord, setSelectedFolderForRecord] = useState<string>('');
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  // Incrementing sessionKey guarantees a completely fresh 00:00:00 Record screen every time!
  const [recordSessionKey, setRecordSessionKey] = useState(0);

  useEffect(() => {
    loadStore().then((data) => {
      setFolders(data.folders);
      setMeetings(data.meetings);
      setSettings(data.settings);
      if (data.meetings.length > 0) setActiveMeetingId(data.meetings[0].id);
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

  const goRecordFresh = (targetFolderId = '') => {
    releaseAllMicResources().catch(() => {});
    setSelectedFolderForRecord(targetFolderId);
    setRecordSessionKey((k) => k + 1);
    setRoute('record');
  };

  const handleNavigate = (next: MobileRoute) => {
    if (next === 'record') {
      goRecordFresh('');
      return;
    }
    releaseAllMicResources().catch(() => {});
    setRoute(next);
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
    const remaining = folders.filter((f) => f.id !== id);
    const moved = meetings.map((m) => (m.folderId === id ? { ...m, folderId: '' } : m));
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

  const activeMeeting = meetings.find((m) => m.id === activeMeetingId) ?? null;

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
      <StatusBar style={route === 'record' ? 'light' : 'dark'} />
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
          onRecordIntoFolder={(fid) => goRecordFresh(fid)}
        />
      )}
      {route === 'record' && (
        <RecordingScreen
          key={recordSessionKey}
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
          onStartRecord={() => goRecordFresh(activeMeeting?.folderId || '')}
          onGoFolders={() => setRoute('saved')}
        />
      )}

      <MobileFloatingNav active={route} onNavigate={handleNavigate} />
    </SafeAreaProvider>
  );
}
