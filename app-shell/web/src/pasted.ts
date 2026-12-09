/** The bits of a clipboard a paste reads: its items where the browser gives them, else its files. */
export interface Clip {
  readonly items?: ArrayLike<{ kind: string; type: string; getAsFile(): File | null }>;
  readonly files?: ArrayLike<File>;
}

/**
 * What a paste into the line carries: the files in it (a screenshot, an image copied off a page, a file from the
 * desktop), and whether its words should still land in the line. An image copied off a page brings its html along;
 * that html is not words the person typed, so only plain text keeps the paste.
 */
export function pasted(c: Clip): { files: File[]; keepText: boolean } {
  const items = Array.from(c.items ?? []);
  const fromItems = items.filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter((f): f is File => f !== null);
  const files = fromItems.length ? fromItems : Array.from(c.files ?? []);
  const keepText = !files.length || items.some((i) => i.kind === 'string' && i.type === 'text/plain');
  return { files, keepText };
}
