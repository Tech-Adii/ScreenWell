import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Headphones, Play, Shuffle, Square } from 'lucide-react';
import { storyFits } from '../shared/break-stories';
import { formatCountdown } from '../shared/wellness';
import {
  storyLanguages,
  storyCategories,
  storiesFor,
  type StoryCategory,
  type StoryLanguage,
} from './storyLibrary';
import { stopSpeech } from './speech';

type Story = ReturnType<typeof storiesFor>[number];
const noStories: Story[] = [];

export default function BreakStories({ remainingMs }: { remainingMs?: number }) {
  const timed = remainingMs !== undefined;
  const headingId = useId();
  const player = useRef<HTMLAudioElement>(null);
  const [language, setLanguage] = useState<StoryLanguage | ''>(timed ? '' : 'en');
  const [category, setCategory] = useState<StoryCategory>('any');
  const [selectedId, setSelectedId] = useState('');
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState('');
  const stories = useMemo(
    () => (language ? storiesFor(language, category) : noStories),
    [language, category],
  );
  const selected = stories.find((story) => story.id === selectedId);
  const fits = (story: Story) => remainingMs === undefined || storyFits(story.seconds, remainingMs);
  const playable = stories.filter(fits);

  useEffect(() => {
    const audio = player.current;
    return () => audio?.pause();
  }, []);

  const play = async (story: Story) => {
    const audio = player.current;
    if (!audio || !fits(story)) return;
    const src = new URL(`./stories/${story.file}`, window.location.href).href;
    setSelectedId(story.id);
    setStatus('');
    setPlaying(true);
    stopSpeech();
    if (audio.src === src) audio.currentTime = 0;
    else audio.src = src;
    audio.volume = 0.78;
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setPlaying(false);
      setStatus('Audio could not play. Try again or read the transcript.');
    }
  };

  const playRandom = () => {
    const alternatives = playable.filter((story) => story.id !== selectedId);
    const pool = alternatives.length > 0 ? alternatives : playable;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) void play(next);
  };

  return (
    <section className="card break-stories" aria-labelledby={headingId}>
      <div className="break-story-heading">
        <span className="stat-icon green" aria-hidden="true">
          <Headphones size={21} />
        </span>
        <div>
          <h1 id={headingId}>{timed ? 'Story break' : 'Stories'}</h1>
          <p className="muted">
            {timed
              ? 'Choose a language and a category, then look away as you listen.'
              : '30 short stories to listen to in English, Hindi, or Kannada.'}
          </p>
        </div>
      </div>
      <div className="break-story-controls">
        <label>
          Language
          <select
            value={language}
            disabled={playing}
            onChange={(event) => {
              setLanguage(event.target.value as StoryLanguage | '');
              setSelectedId('');
              setStatus('');
            }}
          >
            <option value="" disabled>
              Choose a language
            </option>
            {Object.entries(storyLanguages).map(([code, name]) => (
              <option value={code} lang={code} key={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select
            value={category}
            disabled={playing || !language}
            onChange={(event) => {
              setCategory(event.target.value as StoryCategory);
              setSelectedId('');
              setStatus('');
            }}
          >
            {Object.entries(storyCategories).map(([code, name]) => (
              <option value={code} key={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button className="primary" onClick={playRandom} disabled={playing || !playable.length}>
          <Shuffle size={16} aria-hidden="true" /> Play a random story
        </button>
      </div>
      <div className="break-story-controls">
        <label>
          Browse stories
          <select
            aria-label="Story"
            lang={language || 'en'}
            value={selectedId}
            disabled={playing || !stories.length}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setStatus('');
            }}
          >
            <option value="" disabled>
              {stories.length ? `Choose from ${stories.length} stories` : 'Choose a language first'}
            </option>
            {stories.map((story) => (
              <option value={story.id} key={story.id}>
                {story.title} · {formatCountdown(story.seconds * 1000)}
              </option>
            ))}
          </select>
        </label>
        <button
          className="secondary"
          disabled={!playing && (!selected || !fits(selected))}
          onClick={() => {
            if (playing) player.current?.pause();
            else if (selected) void play(selected);
          }}
        >
          {playing ? (
            <Square size={15} aria-hidden="true" />
          ) : (
            <Play size={16} aria-hidden="true" />
          )}
          {playing ? 'Stop story' : 'Play story'}
        </button>
      </div>
      {selected && (
        <div className="break-story-selection">
          <h2 lang={language || 'en'}>{selected.title}</h2>
          {selected.source && <p className="muted">Retelling from {selected.source}</p>}
        </div>
      )}
      <audio
        ref={player}
        preload="none"
        onPlaying={() => {
          setPlaying(true);
          setStatus('Playing. You can look away now.');
        }}
        onPause={() => {
          setPlaying(false);
          setStatus('');
        }}
        onEnded={() => {
          setPlaying(false);
          setStatus(timed ? 'Story finished. Enjoy the rest of your break.' : 'Story finished.');
        }}
        onError={() => {
          setPlaying(false);
          setStatus('Audio could not play. Try again or read the transcript.');
        }}
      />
      <div className="break-story-footer muted">
        <p className="break-story-status" role="status">
          {status ||
            (language && !playable.length
              ? 'There isn’t enough time left for a story in this category.'
              : 'Narration and transcripts are available offline.')}
        </p>
        {timed && (
          <span role="timer" aria-label="Break time remaining">
            {formatCountdown(remainingMs)} left
          </span>
        )}
      </div>
      {selected && (
        <details className="break-story-transcript" key={selected.id}>
          <summary>Read the transcript</summary>
          <div lang={language || 'en'}>
            {selected.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
