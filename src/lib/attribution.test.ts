import { describe, expect, it } from 'vitest';
import { parseAttribution } from './attribution';

describe('parseAttribution', () => {
  it('keeps links and decodes entities', () => {
    expect(
      parseAttribution(
        'Powered by <a href="https://www.geoapify.com/">Geoapify</a> | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
      ),
    ).toEqual([
      { text: 'Powered by ' },
      { text: 'Geoapify', href: 'https://www.geoapify.com/' },
      { text: ' | © ' },
      {
        text: 'OpenStreetMap',
        href: 'https://www.openstreetmap.org/copyright',
      },
      { text: '-Mitwirkende' },
    ]);
  });

  it('drops other tags and non-web links', () => {
    expect(parseAttribution('<b>Karte</b> <a href="javascript:alert(1)">X</a>')).toEqual([
      { text: 'Karte ' },
      { text: 'X' },
    ]);
  });
});
