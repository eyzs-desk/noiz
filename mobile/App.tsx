import './global.css';
import React, { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SEED_MEETINGS, type MeetingRecord } from '@noiz/shared';
import { SplashScreen } from './src/screens/SplashScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { RecordingScreen } from './src/screens/RecordingScreen';
import { ChatsScreen } from './src/screens/ChatsScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { MobileFloatingNav, type MobileRoute } from './src/components/MobileFloatingNav';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [route, setRoute] = useState<MobileRoute>('home');
  const [activeMeeting, setActiveMeeting] = useState<MeetingRecord>(SEED_MEETINGS[0]);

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
      {route === 'saved' && <SavedScreen onNavigate={setRoute} />}
      {route === 'chats' && <ChatsScreen onNavigate={setRoute} />}
      {route === 'record' && (
        <RecordingScreen
          onProcessed={(meeting) => {
            setActiveMeeting(meeting);
            setRoute('result');
          }}
        />
      )}
      {route === 'result' && <ResultScreen meeting={activeMeeting} />}

      <MobileFloatingNav active={route} onNavigate={setRoute} />
    </SafeAreaProvider>
  );
}
