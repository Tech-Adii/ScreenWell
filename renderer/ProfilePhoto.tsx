import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';

export function Avatar({ name, photo }: { name: string; photo: string | null }) {
  return (
    <span className="avatar profile-avatar" aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : (name.trim()[0]?.toUpperCase() ?? <Camera size={16} />)}
    </span>
  );
}

export function ProfilePhoto({
  name,
  photo,
  onChange,
  compact = false,
}: {
  name: string;
  photo: string | null;
  onChange: (photo: string | null) => void;
  compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (file: File) => {
    setError('');
    if (
      file.size > 10 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    ) {
      setError('Choose a JPG, PNG or WebP photo under 10 MB.');
      return;
    }
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 192;
        const side = Math.min(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Photo editor unavailable.');
        context.drawImage(
          bitmap,
          (bitmap.width - side) / 2,
          (bitmap.height - side) / 2,
          side,
          side,
          0,
          0,
          192,
          192,
        );
        const resized = canvas.toDataURL('image/webp', 0.84);
        if (!resized.startsWith('data:image/webp;base64,'))
          throw new Error('Photo conversion failed.');
        onChange(resized);
      } finally {
        bitmap.close();
      }
    } catch {
      setError('Couldn’t open this photo. Try another image.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`profile-photo ${compact ? 'compact' : ''}`}>
      <Avatar name={name} photo={photo} />
      <div>
        <div className="photo-actions">
          <input
            ref={input}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void pick(file);
            }}
          />
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {busy ? 'Opening photo…' : photo ? 'Change photo' : 'Add photo'}
          </button>
          {photo && (
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => {
                setError('');
                onChange(null);
              }}
            >
              Remove photo
            </button>
          )}
        </div>
        <small>Optional · stored on this device</small>
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}
