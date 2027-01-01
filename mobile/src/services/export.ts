import { Linking } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { DEFAULT_KOP_SURAT, type MeetingRecord } from '@noiz/shared';

export async function exportNotulenPdf(meeting: MeetingRecord) {
  const n = meeting.notulen;
  const tpl = n.template ?? 'umum';
  const kop = n.kopSurat ?? DEFAULT_KOP_SURAT;

  const headerHtml =
    tpl === 'instansi'
      ? `
        <div class="kop">
          <h2>${kop.subJudul}</h2>
          <h1>${kop.namaOrganisasi}</h1>
          <p>${kop.alamat}</p>
        </div>`
      : '';

  const signHtml =
    tpl === 'instansi'
      ? `
        <div class="sign">
          <div>Mengetahui,<br/><strong>${kop.penandatanganLabel || 'Pimpinan'}</strong><br/><br/><br/><br/>( ${kop.penandatanganNama || '______________________'} )</div>
          <div style="text-align:right;">${n.tanggal}<br/><strong>Notulis</strong><br/><br/><br/><br/>( ${kop.notulisNama || '______________________'} )</div>
        </div>`
      : '';

  const html = `
    <!DOCTYPE html>
    <html lang="id">
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Helvetica, Arial, sans-serif; color: #111; padding: 28px 36px; line-height: 1.45; }
          .kop { text-align: center; border-bottom: 4px double #000; padding-bottom: 12px; margin-bottom: 20px; }
          .kop h2 { margin: 0; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #444; }
          .kop h1 { margin: 4px 0; font-size: 18px; letter-spacing: 1px; text-transform: uppercase; }
          .kop p { margin: 0; font-size: 11px; color: #444; }
          .title { text-align: ${tpl === 'instansi' ? 'center' : 'left'}; margin-bottom: 18px; }
          .badge { display: inline-block; background: #FFE66D; padding: 3px 10px; border-radius: 99px; font-size: 10px; font-weight: bold; }
          .title h3 { margin: 8px 0 2px; font-size: 18px; }
          .title span.meta { font-size: 11px; color: #555; }
          .box { background: #f8f7f2; padding: 10px 14px; border-radius: 8px; margin-bottom: 14px; font-size: 12px; }
          h4 { margin: 16px 0 6px; font-size: 13px; border-bottom: 1px solid #ddd; padding-bottom: 3px; }
          ol, ul { margin: 4px 0; padding-left: 20px; font-size: 12px; }
          li { margin-bottom: 5px; }
          .sign { display: flex; justify-content: space-between; margin-top: 40px; font-size: 12px; }
        </style>
      </head>
      <body>
        ${headerHtml}
        <div class="title">
          <span class="badge">${tpl === 'instansi' ? 'NOTULEN RESMI' : tpl === 'komunitas' ? 'CATATAN KOMUNITAS' : 'RINGKASAN RAPAT'}</span>
          <h3>${n.judul}</h3>
          ${tpl === 'instansi' && n.nomorSurat ? `<span class="meta">Nomor: ${n.nomorSurat}</span>` : ''}
        </div>
        <div class="box">
          <strong>Hari / Tanggal:</strong> ${n.tanggal}<br/>
          <strong>Tempat / Media:</strong> ${n.lokasi}<br/>
          <strong>Durasi Rekaman:</strong> ${meeting.duration}
        </div>
        <h4>Ringkasan Pembahasan</h4>
        <p style="font-size:12px;">${n.ringkasan}</p>
        <h4>Peserta</h4>
        <p style="font-size:12px;">${n.peserta.join(', ')}</p>
        <h4>Keputusan & Poin Utama</h4>
        <ol>${n.keputusan.map((k) => `<li>${k}</li>`).join('')}</ol>
        <h4>To-Do List / Tindak Lanjut</h4>
        <ul>${n.todoList.map((t) => `<li>${t.done ? '☑' : '☐'} <strong>${t.task}</strong> — PIC: ${t.owner} (${t.due})</li>`).join('')}</ul>
        ${signHtml}
      </body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Notulen — ${n.judul}`,
    });
  }
  return uri;
}

/** Backwards-compatible alias */
export const exportKopSuratDesaPdf = exportNotulenPdf;

export async function shareToWhatsApp(meeting: MeetingRecord) {
  const n = meeting.notulen;
  const tpl = n.template ?? 'umum';
  const kop = n.kopSurat ?? DEFAULT_KOP_SURAT;
  const text = [
    tpl === 'instansi' ? `*NOTULEN RESMI — ${kop.namaOrganisasi}*` : `*NOTULEN RAPAT — NOIZ*`,
    `_${n.judul}_`,
    `Tanggal: ${n.tanggal}`,
    `Lokasi: ${n.lokasi}`,
    ``,
    `*Keputusan:*`,
    ...n.keputusan.map((k, i) => `${i + 1}. ${k}`),
    ``,
    `*To-Do:*`,
    ...n.todoList.map((t) => `${t.done ? '✅' : '⬜'} ${t.task} (${t.owner})`),
    ``,
    `_NOIZ — noiz.vercel.app_`,
  ].join('\n');
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  await Linking.openURL(url);
}
