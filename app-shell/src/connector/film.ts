/*
 * A film put up as it is (CONTEXT.md Page): chosen in Mine or shared from another app, it is a page whose one file it is, and
 * plays at once. It is where a work can begin: an AI of the person's takes it apart and makes it again as something a finger
 * moves (FILM, find_capabilities).
 */

/** The film a file is, by what is in it: an mp4 (or a phone's mov, which is one) or a webm. Null for a still or a sound kept in the same box. */
export function filmIn(b: Uint8Array): 'mp4' | 'webm' | null {
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  const at = String.fromCharCode(...b.subarray(4, 12));
  return at.startsWith('ftyp') && !/^(?:avi[fs]|hei[cxms]|hev[cxms]|mif1|msf1|M4[AB] )$/.test(at.slice(4)) ? 'mp4' : null;
}

/**
 * Its page. The film fills the screen where it is near the screen's own shape, and is seen whole where it is not. A tap gives
 * it its sound and takes it away. It holds, goes on and goes to a second as the app asks (frame.ts clock).
 */
export const filmPage = (title: string, file: string): string => {
  const name = title.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${name}</title>
<style>
html, body { margin: 0; height: 100%; background: #000; }
video { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: contain; }
video.fills { object-fit: cover; }
</style>
</head>
<body>
<video src="${file}" aria-label="${name}" muted playsinline autoplay loop></video>
<script>
const film = document.querySelector('video');
const fit = () => { const r = film.videoWidth / film.videoHeight / (innerWidth / innerHeight); film.classList.toggle('fills', r > .75 && r < 1.34); };
film.addEventListener('loadedmetadata', fit); addEventListener('resize', fit);
film.addEventListener('timeupdate', () => window.tiffinTime?.(film.currentTime, film.duration));
film.addEventListener('click', () => { film.muted = !film.muted; film.play().catch(() => {}); });
addEventListener('tiffinhold', () => film.pause());
addEventListener('tiffinresume', () => film.play().catch(() => {}));
addEventListener('tiffinseek', (e) => { film.currentTime = Math.min(e.detail.t, film.duration || 0); });
</script>
</body>
</html>`;
};

/** Whether a page's html is that page still: a film as it came. */
export const isFilm = (html: string): boolean => /<video src="film\.(?:mp4|webm)" aria-label=/.test(html) && html.length < 4000;

/** What an AI is told of a film a person brings: how to take it apart, and make what is in it touchable. */
export const FILM = 'A film the person brings, from a generator, a phone or an editor, goes up as it is: an index.html that plays it and the .mp4 beside it. That is a beginning. What moves in it can be made again in code, so that a finger moves what the film only showed, and whoever comes next can change it with a word. Look at it first: its frames, one a second and one at every cut, and its sound. Write down what is in it: its scenes with their seconds, each thing that moves and how it moves, the words and when they come, the music. Then make each in the form that suits it: words as text, flat shapes as svg or canvas, depth as three.js, a repeated thing as one drawn once, the music as a file of its own. What was filmed of the real world, a face or a place, stays film, cut to its part, with what can be touched laid over it. A generator is for the one thing neither code nor the film can give. Keep the film\'s own time by the page\'s clock (kind frame), set its frames beside yours at the same seconds, and give the finger the thing the film is about. It goes up as an update of the film\'s page, or as a page of its own with made_from, and then the film and what came of it stand in one line.';
export const FILM_LINE = 'A film the person brings goes up as it is, an index.html that plays it and the .mp4 beside it, and can then be made again in code so that a finger moves what it only showed. Ask again with kind motion for how to take one apart.';
/** Said with the source of a page that is still one: the person's own, whose file is there to read, or another maker's. */
export const FILM_READ = (own: boolean): string => 'It is a film as it came: ' + (own ? 'its file is under files_url.' : 'copy_template makes the person a spin-off, and the film\'s file can be read from that.') + ' find_capabilities with kind motion says, at film_brought, how to take it apart and make again in code what they ask for, so that a finger moves it.';
