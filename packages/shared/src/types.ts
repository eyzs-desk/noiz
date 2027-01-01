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
  speaker: string;
  avatarKey: 'mbah-roo' | 'jordan' | 'dennis' | 'ai' | 'molly';
  timestamp: string;
  text: string;
  tag: LangTag;
  matchedWords: string[];
  translationIndo?: string;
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
}

export interface MeetingFolder {
  id: string;
  name: string;
  slug: string;
  itemCount: number;
  color: string;
  tabColor: string;
  textColor: string;
  badgeIcon:
    | 'avatar-mbah-roo'
    | 'avatar-jordan'
    | 'avatar-dennis'
    | 'avatar-ai'
    | 'avatar-molly'
    | 'frog'
    | 'mic'
    | 'notebook'
    | 'scooter'
    | 'esteh'
    | 'cassette';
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
  role: string;
  langBadge: LangTag | 'AI' | 'CAMPUR';
  time: string;
  message: string;
  color: string;
  textColor: string;
  avatar: string;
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
  source: 'online-groq' | 'offline-whisper' | 'demo';
  segments: TranscriptSegment[];
  notulen: NotulenSummary;
}
