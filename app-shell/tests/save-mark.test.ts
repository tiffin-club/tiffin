import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Fork, Keep } from '../web/src/icons.js';
import { CardRows } from '../web/src/More.js';
import { Rail } from '../web/src/Rail.js';
import type { PageInfo } from '../web/src/api.js';

const page = { id: 'pg_aaaaaaaaaaaa', title: 'Tide clock', likes: 0 } as PageInfo;
const shape = (icon: typeof Keep | typeof Fork): string => /<path d="[^"]+"/.exec(renderToStaticMarkup(createElement(icon)))![0];
const none = (): void => undefined;

describe('one mark, one meaning', () => {
  it('draws Save as a ribbon, on the rail and in the card, and leaves the second page to a spin-off', () => {
    for (const html of [
      renderToStaticMarkup(createElement(Rail, { page, liked: false, onLike: none, onMore: none, onFork: none } as unknown as Parameters<typeof Rail>[0])),
      renderToStaticMarkup(createElement(CardRows, { page, liked: false, onLike: none, onFork: none })),
    ]) {
      expect(html).toContain('Save');
      expect(html).toContain(shape(Keep));
      expect(html).not.toContain(shape(Fork));
    }
  });
});
