import type { SupportedLanguageCode } from '../constants/languages';

export function getDisplayedLanguage(requestedLanguage: SupportedLanguageCode, hasTranslation: boolean) {
  return hasTranslation ? requestedLanguage : 'en';
}

export function getExplanationVoices<T extends { language: string; identifier: string }>(
  voices: T[],
  language: SupportedLanguageCode,
  preferredId?: string,
) {
  const matchingVoices = voices.filter(
    (voice) => voice.language?.toLowerCase().split(/[-_]/, 1)[0] === language
  );
  return {
    matchingVoices,
    preferredVoice: matchingVoices.find((voice) => voice.identifier === preferredId),
    voiceFor: (id?: string) => matchingVoices.find((voice) => voice.identifier === id)?.identifier ??
      (language === 'en' ? undefined : matchingVoices[0]?.identifier),
  };
}
