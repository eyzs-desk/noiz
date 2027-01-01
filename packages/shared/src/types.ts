export type LangTag = 'KROMO' | 'NGOKO' | 'INDO';

export type NotulenTemplate = 'umum' | 'komunitas' | 'instansi';

export interface KopSuratConfig {
  namaOrganisasi: string;
  subJudul: string;
  alamat: string;
  penandatanganLabel: string;
  penandatanganNama: string;
  notulisNama: string;
}

export interface TranscriptSegment {
  id: string;
  /** Stable speaker slot id (e.g. "speaker-1") so renaming propagates cleanly during crosscheck */
  speakerId: string;
  /** Display name — starts as "Pembicara 1", editable in Crosscheck mode */
  speaker: string;
  /** Legacy optional key kept for backward compatibility */
  avatarKey?: 'mbah-roo' | 'jordan' | 'dennis' | 'ai' | 'molly';
  timestamp: string;
  text: string;
  tag: LangTag;
  matchedWords: string[];
  translationIndo?: string;
  /** Flag set once user reviews/confirms this segment in Crosscheck */
  verified?: boolean;
}

export interface TodoItem {
  id: string;
  task: string;
  owner: string;
  due: string;
  done: boolean;
}

export interface NotulenSummary {
  judul: string;
  template: NotulenTemplate;
  nomorSurat?: string;
  tanggal: string;
  lokasi: string;
  peserta: string[];
  ringkasan: string;
  keputusan: string[];
  todoList: TodoItem[];
  statistikBahasa: {
    KROMO: number;
    NGOKO: number;
    INDO: number;
  };
  kopSurat?: KopSuratConfig;
  crosschecked?: boolean;
}

export interface MeetingFolder {
  id: string;
  name: string;
  slug: string;
  itemCount: number;
  color: string;
  tabColor: string;
  textColor: string;
  badgeInitials: string;
  badgeBg: string;
  badgeText: string;
  peekingCards: {
    title: string;
    subtitle: string;
    bg: string;
    accent?: string;
    image?: string;
  }[];
  hasFrogOverlay?: boolean;
  filterTag?: LangTag | 'ALL';
}

export interface ChatBubbleItem {
  id: string;
  sender: string;
  initials: string;
  avatarBg: string;
  avatarText: string;
  role: string;
  langBadge: LangTag | 'AI' | 'CAMPUR';
  time: string;
  message: string;
  color: string;
  textColor: string;
  unread?: number;
  tailSide: 'left' | 'right';
  sticker?: 'cassette' | 'worm' | 'frog' | 'mic' | 'esteh';
  meetingId: string;
}

export interface MeetingRecord {
  id: string;
  folderId: string;
  title: string;
  date: string;
  duration: string;
  location: string;
  audioUrl?: string;
  source: 'online-groq' | 'offline-whisper' | 'live-stt' | 'demo';
  segments: TranscriptSegment[];
  notulen: NotulenSummary;
}
