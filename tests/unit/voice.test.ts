import { afterEach, describe, expect, it, vi } from 'vitest';
import { speakOffline, stopSpeech } from '../../renderer/speech';
import { coachRoutine } from '../../renderer/exerciseLibrary';
afterEach(() => {
  stopSpeech();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function mockSpeech() {
  const bus = new EventTarget();
  const voices: { localService: boolean; lang: string; voiceURI?: string }[] = [];
  const synth = {
    getVoices: () => voices,
    speak: vi.fn(),
    cancel: vi.fn(),
    addEventListener: bus.addEventListener.bind(bus),
    removeEventListener: bus.removeEventListener.bind(bus),
  };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  );
  return { bus, voices, synth };
}
describe('offline speech', () => {
  it('waits for local voices and speaks once without using remote voices', () => {
    vi.useFakeTimers();
    const { bus, voices, synth } = mockSpeech();
    voices.push({ localService: false, lang: 'en-US' });
    speakOffline('Please sit straight.');
    expect(synth.speak).not.toHaveBeenCalled();
    voices.push({ localService: true, lang: 'en-IN' });
    bus.dispatchEvent(new Event('voiceschanged'));
    bus.dispatchEvent(new Event('voiceschanged'));
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect(synth.speak.mock.calls[0][0].voice).toBe(voices[1]);
  });
  it('reports missing voices and never replays a canceled request', () => {
    vi.useFakeTimers();
    const { bus, voices, synth } = mockSpeech();
    const status = vi.fn();
    speakOffline('First', status);
    vi.advanceTimersByTime(2000);
    expect(status).toHaveBeenCalledWith('No offline voice is installed for this language.');
    const cancel = speakOffline('Second');
    cancel();
    voices.push({ localService: true, lang: 'en-US' });
    bus.dispatchEvent(new Event('voiceschanged'));
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it('uses the selected local voice, reads each segment and reports completion once', () => {
    const { voices, synth } = mockSpeech();
    const finish = vi.fn();
    voices.push(
      { localService: true, lang: 'en-US' },
      { localService: false, lang: 'kn-IN', voiceURI: 'remote' },
      { localService: true, lang: 'kn-IN', voiceURI: 'local' },
    );
    const cancel = speakOffline(['One', 'Two'], vi.fn(), {
      language: 'kn',
      voiceURI: 'local',
      rate: 0.9,
      onFinish: finish,
    });
    expect(synth.speak.mock.calls[0][0]).toMatchObject({ voice: voices[2], text: 'One', rate: 0.9 });
    synth.speak.mock.calls[0][0].onend();
    expect(synth.speak.mock.calls[1][0].text).toBe('Two');
    synth.speak.mock.calls[1][0].onend();
    cancel();
    expect(finish).toHaveBeenCalledTimes(1);
    expect(finish).toHaveBeenCalledWith(true);
  });
  it('provides six unique eye and stretch choices with usable steps', () => {
    for (const kind of ['eyes', 'stretch']) {
      const routine = coachRoutine(kind);
      expect(new Set(routine.map((item) => item.id)).size).toBe(6);
      expect(routine.every((item) => item.steps.length >= 3)).toBe(true);
    }
  });
});
