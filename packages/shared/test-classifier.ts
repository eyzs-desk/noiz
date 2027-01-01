import assert from 'node:assert/strict';
import { classifySentence, MANDATORY_DICTIONARY, tagTranscriptText } from './src/classifier.ts';

// Verify mandatory dictionary coverage
const expected = [
  'kulo', 'panjenengan', 'njenengan', 'sampean', 'nyuwun', 'matur', 'nuwun',
  'arek', 'kon', 'koen', 'rek', 'cak', 'wes', 'durung', 'piye', 'lapo',
];
for (const word of expected) {
  assert.ok(
    (MANDATORY_DICTIONARY as readonly string[]).includes(word),
    `Missing mandatory word: ${word}`
  );
}

// Verify exact priority rules
assert.equal(classifySentence('Kulo nyuwun tulung panjenengan rawuh, matur nuwun').tag, 'KROMO');
assert.equal(classifySentence('Rek, arek-arek wes siap. Kon piye durung teko?').tag, 'NGOKO');
assert.equal(classifySentence('Rapat koordinasi anggaran desa tahun 2027 dimulai pukul 08.00').tag, 'INDO');
assert.equal(classifySentence('Cak, koen lapo nang balai desa?').tag, 'NGOKO');
assert.equal(classifySentence('Njenengan sampun dhahar?').tag, 'KROMO');
assert.equal(classifySentence('Sampean wes mangan opo durung?').tag, 'NGOKO');
// Mixed sentence with both kulo & rek -> Kromo priority
assert.equal(classifySentence('Rek kulo matur nuwun').tag, 'KROMO');

const tagged = tagTranscriptText(
  'Kulo matur nuwun sanget.\nArek-arek wes teko rek.\nLaporan RAB Desa Laren sudah selesai.'
);
assert.equal(tagged.length, 3);
assert.equal(tagged[0].tag, 'KROMO');
assert.equal(tagged[1].tag, 'NGOKO');
assert.equal(tagged[2].tag, 'INDO');

console.log('✅ All NOIZ 3-language classifier tests passed!');
