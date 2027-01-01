import type {
  KopSuratConfig,
  LangTag,
  NotulenSummary,
  NotulenTemplate,
  TodoItem,
  TranscriptSegment,
} from './types';

/**
 * Mandatory dictionary required for NOIZ trilingual detection:
 * kulo, panjenengan, njenengan, sampean, nyuwun, matur, nuwun,
 * arek, kon, koen, rek, cak, wes, durung, piye, lapo
 */
export const KROMO_WORDS = [
  'kulo',
  'kula',
  'panjenengan',
  'njenengan',
  'nyuwun',
  'matur',
  'nuwun',
  'ngapunten',
  'dinten',
  'sampun',
  'dereng',
  'saged',
  'dalem',
  'mangke',
  'menawi',
  'ingkang',
  'punika',
  'niki',
  'nderek',
  'monggo',
  'sumangga',
  'rawuh',
  'dhawuh',
  'sugeng',
  'ndalu',
  'enjang',
  'sonten',
  'ngaturi',
  'pareng',
  'dipun',
] as const;

export const NGOKO_WORDS = [
  'arek',
  'kon',
  'koen',
  'rek',
  'cak',
  'wes',
  'wis',
  'durung',
  'piye',
  'lapo',
  'sampean',
  'opo',
  'ora',
  'gak',
  'nggak',
  'nang',
  'ndek',
  'engko',
  'mengko',
  'saiki',
  'mari',
  'meneh',
  'gae',
  'ngono',
  'ngene',
  'iki',
  'iku',
  'kuwi',
  'sing',
  'lho',
  'yo',
  'yaopo',
  'mbak',
  'mas',
  'tahu',
  'ndang',
  'ae',
  'wae',
  'sek',
  'ono',
  'kudu',
  'iso',
  'jarene',
  'nangis',
  'turu',
  'mangan',
  'ngombe',
  'tuku',
  'ngrungokne',
] as const;

/** Mandatory explicit priority subset */
export const MANDATORY_DICTIONARY = [
  'kulo',
  'panjenengan',
  'njenengan',
  'sampean',
  'nyuwun',
  'matur',
  'nuwun',
  'arek',
  'kon',
  'koen',
  'rek',
  'cak',
  'wes',
  'durung',
  'piye',
  'lapo',
] as const;

export const DEFAULT_KOP_SURAT: KopSuratConfig = {
  namaOrganisasi: 'NAMA INSTANSI / ORGANISASI',
  subJudul: 'Unit / Divisi / Desa',
  alamat: 'Alamat lengkap • Kota • Kontak / Email',
  penandatanganLabel: 'Pimpinan / Penanggung Jawab',
  penandatanganNama: '',
  notulisNama: '',
};

const KROMO_SET = new Set<string>(KROMO_WORDS);
const NGOKO_SET = new Set<string>(NGOKO_WORDS);

// Strong Kromo triggers checked first
const PRIORITY_KROMO = ['kulo', 'panjenengan', 'matur', 'njenengan', 'nyuwun', 'nuwun'];
// Strong Ngoko triggers checked second
const PRIORITY_NGOKO = ['arek', 'kon', 'wes', 'rek', 'koen', 'cak', 'durung', 'piye', 'lapo', 'sampean'];

export interface ClassificationResult {
  tag: LangTag;
  matchedWords: string[];
  color: string;
  label: string;
}

const COLOR_MAP: Record<LangTag, string> = {
  KROMO: '#FF6B9D',
  NGOKO: '#FFE66D',
  INDO: '#FF8C42',
};

const LABEL_MAP: Record<LangTag, string> = {
  KROMO: 'Kromo Alus',
  NGOKO: 'Ngoko Kasar',
  INDO: 'Indonesia',
};

function tokenizeWords(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Classifies a single utterance into [KROMO], [NGOKO], or [INDO].
 * 1) Contains kulo / panjenengan / matur / njenengan / nyuwun / nuwun (or Kromo lexicon) -> PINK KROMO
 * 2) Contains arek / kon / wes / rek / koen / cak / durung / piye / lapo / sampean (or Ngoko lexicon) -> YELLOW NGOKO
 * 3) Otherwise -> ORANGE INDO
 */
export function classifySentence(text: string): ClassificationResult {
  const words = tokenizeWords(text);
  const kromoHits = new Set<string>();
  const ngokoHits = new Set<string>();

  for (const w of words) {
    if (PRIORITY_KROMO.includes(w) || KROMO_SET.has(w)) {
      kromoHits.add(w);
    } else if (PRIORITY_NGOKO.includes(w) || NGOKO_SET.has(w)) {
      ngokoHits.add(w);
    }
  }

  let tag: LangTag = 'INDO';
  let matchedWords: string[] = [];

  if (words.some((w) => PRIORITY_KROMO.includes(w)) || kromoHits.size > 0) {
    tag = 'KROMO';
    matchedWords = Array.from(kromoHits);
  } else if (words.some((w) => PRIORITY_NGOKO.includes(w)) || ngokoHits.size > 0) {
    tag = 'NGOKO';
    matchedWords = Array.from(ngokoHits);
  }

  return {
    tag,
    matchedWords,
    color: COLOR_MAP[tag],
    label: LABEL_MAP[tag],
  };
}

export function tagTranscriptText(rawText: string): Array<{
  text: string;
  tag: LangTag;
  matchedWords: string[];
  formattedLine: string;
}> {
  const lines = rawText
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const clean = line.replace(/^\[(KROMO|NGOKO|INDO)\]\s*/i, '');
    const res = classifySentence(clean);
    return {
      text: clean,
      tag: res.tag,
      matchedWords: res.matchedWords,
      formattedLine: `[${res.tag}] ${clean}`,
    };
  });
}

export function computeLanguageStats(segments: Array<{ tag: LangTag }>) {
  const counts = { KROMO: 0, NGOKO: 0, INDO: 0 };
  for (const s of segments) {
    counts[s.tag] = (counts[s.tag] ?? 0) + 1;
  }
  return counts;
}

const SIMPLE_INDO_GLOSS: Array<[RegExp, string]> = [
  [/\bkulo\b|\bkula\b/gi, 'saya'],
  [/\bpanjenengan\b|\bnjenengan\b|\bsampean\b/gi, 'Anda'],
  [/\bnyuwun sewu\b/gi, 'permisi/mohon maaf'],
  [/\bnyuwun\b/gi, 'memohon'],
  [/\bmatur nuwun\b/gi, 'terima kasih'],
  [/\bngapunten\b/gi, 'mohon maaf'],
  [/\bsampun\b|\bwes\b|\bwis\b/gi, 'sudah'],
  [/\bdereng\b|\bdurung\b/gi, 'belum'],
  [/\bdinten niki\b/gi, 'hari ini'],
  [/\bpiye\b|\byaopo\b/gi, 'bagaimana'],
  [/\blapo\b/gi, 'sedang apa / mengapa'],
  [/\barek-arek\b|\barek\b/gi, 'teman-teman / rekan-rekan'],
  [/\bkon\b|\bkoen\b/gi, 'kamu'],
  [/\brek\b/gi, 'teman-teman'],
  [/\bcak\b/gi, 'kakak/rekan'],
  [/\bora\b|\bgak\b/gi, 'tidak'],
  [/\bopo\b/gi, 'apa'],
  [/\bnang\b|\bndek\b/gi, 'di'],
  [/\bsaiki\b/gi, 'sekarang'],
  [/\bengko\b|\bmengko\b/gi, 'nanti'],
  [/\bgae\b/gi, 'untuk/membuat'],
  [/\bmonggo\b/gi, 'silakan'],
  [/\bsaged\b|\biso\b/gi, 'dapat/bisa'],
  [/\brawuh\b/gi, 'hadir'],
];

export function glossToIndoBaku(sentence: string): string {
  let out = sentence.replace(/^\[(KROMO|NGOKO|INDO)\]\s*/i, '');
  for (const [pattern, replacement] of SIMPLE_INDO_GLOSS) {
    out = out.replace(pattern, replacement);
  }
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/**
 * Deterministic Indonesian baku summarizer & To-Do extractor.
 * Works offline and as fallback when GROQ_API_KEY is absent.
 */
export function buildOfflineNotulen(
  title: string,
  segments: TranscriptSegment[],
  options?: {
    date?: string;
    location?: string;
    template?: NotulenTemplate;
    kopSurat?: KopSuratConfig;
  }
): NotulenSummary {
  const stats = computeLanguageStats(segments);
  const peserta = Array.from(new Set(segments.map((s) => s.speaker)));
  const tanggal =
    options?.date ??
    new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  const lokasi = options?.location ?? 'Online (Google Meet / Tatap Muka)';
  const template: NotulenTemplate = options?.template ?? 'umum';

  const keputusan: string[] = [];
  const todoList: TodoItem[] = [];

  segments.forEach((seg, idx) => {
    const clean = glossToIndoBaku(seg.text);
    if (
      /(anggaran|dana|budget|rab|usul|setuju|sepakat|jadwal|deadline|target|rilis|launching|proposal|lapor|cek|final|desain|event)/i.test(
        seg.text
      )
    ) {
      keputusan.push(clean);
    }
    if (
      /(tolong|kudu|nyuwun|bantu|siap|cek|kirim|rekap|foto|data|hubungi|urus|koordinasi|bikin|gae|follow up|share|rapat|update)/i.test(
        seg.text
      )
    ) {
      todoList.push({
        id: `todo-${idx + 1}`,
        task: clean.length > 92 ? `${clean.slice(0, 89)}...` : clean,
        owner: seg.speaker,
        due: idx % 2 === 0 ? 'Jumat, 8 Jan 2027' : 'Senin, 11 Jan 2027',
        done: false,
      });
    }
  });

  if (keputusan.length === 0 && segments.length > 0) {
    keputusan.push(glossToIndoBaku(segments[0].text));
  }
  if (todoList.length === 0 && segments.length > 0) {
    todoList.push({
      id: 'todo-default',
      task: `Tindak lanjut hasil pembahasan: ${title}`,
      owner: peserta[0] ?? 'Notulis',
      due: 'Jumat, 8 Jan 2027',
      done: false,
    });
  }

  return {
    judul: title,
    template,
    nomorSurat: template === 'instansi' ? '005 / 001 / 2027' : undefined,
    tanggal,
    lokasi,
    peserta: peserta.length > 0 ? peserta : ['Mbah Roo', 'Jordan', 'Dennis', 'Molly'],
    ringkasan: `Rapat "${title}" berlangsung di ${lokasi} dengan campuran bahasa Kromo Alus (${stats.KROMO} segmen), Ngoko (${stats.NGOKO} segmen), dan Bahasa Indonesia (${stats.INDO} segmen). Seluruh poin pembahasan telah dirangkum menjadi Bahasa Indonesia baku beserta tindak lanjut.`,
    keputusan: keputusan.slice(0, 5),
    todoList: todoList.slice(0, 5),
    statistikBahasa: stats,
    kopSurat: options?.kopSurat ?? DEFAULT_KOP_SURAT,
  };
}
