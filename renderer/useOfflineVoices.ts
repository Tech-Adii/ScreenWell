import { useEffect, useState } from 'react';
import { localVoices } from './speech';

export function useOfflineVoices(language: string) {
  const [voices, setVoices] = useState(() => localVoices(language));
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const update = () => setVoices(localVoices(language));
    update();
    synth.addEventListener('voiceschanged', update);
    return () => synth.removeEventListener('voiceschanged', update);
  }, [language]);
  return voices;
}
