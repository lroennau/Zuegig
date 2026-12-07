/** Part of the map attribution: text, optionally linked (a tap opens `href`). */
export type AttributionPart = { text: string; href?: string };

const ENTITIES: Record<string, string> = {
  '&copy;': '©',
  '&amp;': '&',
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
};

function decode(text: string): string {
  return text.replace(/&(copy|amp|nbsp|lt|gt|quot);/g, (entity) => ENTITIES[entity] ?? entity);
}

/**
 * Turns the HTML attribution of the web map (EXPO_PUBLIC_TILE_ATTRIBUTION) into plain parts for
 * the apps. Only `<a href="…">` links are kept; other tags are dropped. Only http(s) links count.
 */
export function parseAttribution(html: string): AttributionPart[] {
  const parts: AttributionPart[] = [];
  const link = /<a\s[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi;
  let last = 0;
  const pushText = (raw: string) => {
    const text = decode(raw.replace(/<[^>]*>/g, ''));
    if (text) parts.push({ text });
  };
  for (let match = link.exec(html); match; match = link.exec(html)) {
    pushText(html.slice(last, match.index));
    const text = decode(match[2].replace(/<[^>]*>/g, ''));
    parts.push(/^https?:\/\//.test(match[1]) ? { text, href: match[1] } : { text });
    last = match.index + match[0].length;
  }
  pushText(html.slice(last));
  return parts;
}
