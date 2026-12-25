/**
 * Copies a text still on its way from the server. Safari lets a page write to the clipboard only inside the tap, so the
 * promise itself is handed over there and then; a browser with no ClipboardItem is given the text once it has come.
 * false: nothing was copied, and the text on screen is there to select.
 */
export async function copySoon(text: Promise<string>, clip: Clipboard | undefined = navigator.clipboard): Promise<boolean> {
  const later = (): Promise<boolean> => text.then((t) => clip!.writeText(t)).then(() => true, () => false);
  if (!clip) return false;
  if (typeof ClipboardItem === 'undefined' || !clip.write) return later();
  return clip.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]).then(() => true, later);
}
