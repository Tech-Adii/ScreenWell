// Only installed, local voices are eligible. Never send narration text to a remote voice.
let cancelCurrent = () => {};
export function stopSpeech() {
  cancelCurrent();
}
export function localVoices(language = 'en'): SpeechSynthesisVoice[] {
  return typeof speechSynthesis === 'undefined'
    ? []
    : speechSynthesis
        .getVoices()
        .filter(
          (voice) => voice.localService && voice.lang.toLowerCase().split(/[-_]/)[0] === language,
        );
}

export function speakOffline(
  text: string | readonly string[],
  status: (message: string) => void = () => {},
  options: {
    language?: string;
    voiceURI?: string | null;
    rate?: number;
    volume?: number;
    onFinish?: (completed: boolean) => void;
  } = {},
) {
  stopSpeech();
  const fail = (message: string) => {
    status(message);
    options.onFinish?.(false);
  };
  if (typeof speechSynthesis === 'undefined') {
    fail('Offline speech is unavailable on this device.');
    return () => {};
  }
  const synth = speechSynthesis;
  const chunks = typeof text === 'string' ? [text] : text;
  let canceled = false,
    started = false;
  const cleanup = () => {
    clearTimeout(timer);
    synth.removeEventListener('voiceschanged', attempt);
  };
  const cancel = () => {
    if (canceled) return;
    canceled = true;
    cleanup();
    synth.cancel();
    options.onFinish?.(false);
  };
  function attempt() {
    if (canceled || started) return;
    const voices = localVoices(options.language);
    const voice =
      voices.find((item) => item.voiceURI === options.voiceURI) ??
      voices.find((item) => item.default) ??
      voices[0];
    if (!voice) return;
    started = true;
    cleanup();
    const finish = (completed: boolean) => {
      canceled = true;
      if (completed) {
        status('Narration finished.');
        options.onFinish?.(true);
      } else fail('The selected offline voice could not play.');
    };
    const read = (index: number) => {
      if (canceled) return;
      if (index === chunks.length) {
        finish(true);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[index]);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = options.rate ?? 0.92;
      utterance.volume = options.volume ?? 0.85;
      utterance.onend = () => read(index + 1);
      utterance.onerror = () => {
        if (!canceled) finish(false);
      };
      try {
        synth.speak(utterance);
      } catch {
        finish(false);
      }
    };
    status('Playing offline voice…');
    read(0);
  }
  cancelCurrent = cancel;
  synth.addEventListener('voiceschanged', attempt);
  const timer = setTimeout(() => {
    cleanup();
    if (!started && !canceled) {
      canceled = true;
      fail('No offline voice is installed for this language.');
    }
  }, 2000);
  attempt();
  return cancel;
}
