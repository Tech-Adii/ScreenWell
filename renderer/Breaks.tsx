import { useState, useEffect, useRef } from 'react';
import { ArrowRight, Check, Pause, Play, X } from 'lucide-react';
import { useDialog } from './useDialog';
export function GuidedBreak({
  seconds,
  onClose,
  onComplete,
  eye = false,
}: {
  seconds: number;
  onClose: () => void;
  onComplete: () => Promise<void>;
  eye?: boolean;
}) {
  const dialogRef = useDialog();
  const [remaining, setRemaining] = useState(seconds),
    [paused, setPaused] = useState(false),
    [done, setDone] = useState(false),
    [saving, setSaving] = useState(false);
  const end = useRef(Date.now() + seconds * 1000);
  const [error, setError] = useState('');
  useEffect(() => {
    if (paused || done) return;
    end.current = Date.now() + remaining * 1000;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((end.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setDone(true);
    }, 250);
    return () => clearInterval(id);
  }, [paused, done]); // deadline keeps the countdown honest when backgrounded
  useEffect(() => {
    if (!done) return;
    setSaving(true);
    void onComplete()
      .catch(() => setError('Your break finished, but we couldn’t save it.'))
      .finally(() => setSaving(false));
  }, [done]);
  return (
    <div className="modal-backdrop">
      <section
        ref={dialogRef}
        className="break-modal"
        role="dialog"
        aria-modal="true"
        aria-label={done ? 'Welcome back' : 'Guided break'}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <button
          autoFocus
          className="dismiss-reminder"
          aria-label="Close guided break"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <p className="eyebrow">{done ? 'A LITTLE SPACE, WELL SPENT' : 'THIS MOMENT IS YOURS'}</p>
        <h1>
          {done ? 'Welcome back.' : eye ? 'Look a little further.' : 'Let your shoulders soften.'}
        </h1>
        <p className="muted">
          {done
            ? 'Take a breath. Choose one small thing to return to.'
            : eye
              ? 'Look at something about 20 feet away. Blink slowly, without strain.'
              : 'Look away from the screen. Breathe naturally. Move only as far as feels comfortable.'}
        </p>
        <div
          className="countdown-ring"
          style={
            { '--progress': `${((seconds - remaining) / seconds) * 360}deg` } as React.CSSProperties
          }
        >
          <div>
            {done ? (
              <Check size={45} />
            ) : (
              <>
                <strong>
                  {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
                </strong>
                <small>no rush</small>
              </>
            )}
          </div>
        </div>
        {done ? (
          <>
            <label>
              Your next small step <span className="optional">optional · not saved</span>
              <input maxLength={100} placeholder="e.g. Finish the next paragraph" />
            </label>
            <button className="primary" disabled={saving} onClick={onClose}>
              Return to my work
              <ArrowRight size={17} />
            </button>
          </>
        ) : (
          <>
            <button className="secondary" onClick={() => setPaused(!paused)}>
              {paused ? <Play size={16} /> : <Pause size={16} />} {paused ? 'Continue' : 'Pause'}
            </button>
            <p className="small-print muted">You can end this break at any time.</p>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <p className="safety muted">
          Stop if you feel pain. This is general wellness guidance, not medical advice.
        </p>
      </section>
    </div>
  );
}
