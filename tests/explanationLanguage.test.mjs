import assert from 'node:assert/strict';
import test from 'node:test';
import { getDisplayedLanguage, getExplanationVoices } from '../utils/explanationLanguage.ts';

test('switching modes preserves the target, but English fallback is not Telugu', () => {
  const cache = { original: 'తెలుగు వివరణ' };
  const shown = (mode) => getDisplayedLanguage('te', Boolean(cache[mode]));

  assert.equal(shown('original'), 'te');
  assert.equal(shown('simple'), 'en');
  cache.simple = 'సులభమైన తెలుగు';
  assert.equal(shown('simple'), 'te');
  assert.equal(shown('original'), 'te');
  assert.equal(getDisplayedLanguage('en', false), 'en');
});

test('only compatible voices are selectable or passed to narration', () => {
  const voices = [
    { identifier: 'other', language: 'tet' }, // A distinct language, not Telugu.
    { identifier: 'te1', language: 'te_IN' },
    { identifier: 'te2', language: 'TE-in' },
    { identifier: 'en', language: 'en-GB' },
  ];
  const telugu = getExplanationVoices(voices, 'te', 'te2');
  assert.deepEqual(telugu.matchingVoices.map((v) => v.identifier), ['te1', 'te2']);
  assert.equal(telugu.preferredVoice?.identifier, 'te2');
  assert.equal(telugu.voiceFor('te2'), 'te2');
  assert.equal(telugu.voiceFor('en'), 'te1');

  const english = getExplanationVoices(voices, 'en', 'te2');
  assert.equal(english.preferredVoice, undefined);
  assert.equal(english.voiceFor('te2'), undefined); // Let the requested English locale choose.
  assert.equal(english.voiceFor('en'), 'en');
  assert.equal(getExplanationVoices(voices, 'hi').voiceFor('en'), undefined);
});
