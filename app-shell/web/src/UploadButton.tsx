import type { JSX } from 'react';
import { Plus } from './icons.js';
import { ACCEPT, type Going } from './upload.js';

/** Put a page's file in Mine: one button; the ring around it is how far it has gone, and turns while tiffin looks at it. */
export function UploadButton({ going, onFile }: { going: Going; onFile: (file: File) => void }): JSX.Element {
  const far = going === 'looking' ? 0.3 : going;
  return <label className="mup tap" data-going={going === null ? undefined : going === 'looking' ? 'looking' : 'sending'}>
    <input type="file" aria-label="Upload" accept={ACCEPT} disabled={going !== null} aria-busy={going !== null} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
    <Plus />
    {far !== null && <svg className="mup-ring" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" pathLength="1" strokeDasharray={`${far} 1`} /></svg>}
  </label>;
}
