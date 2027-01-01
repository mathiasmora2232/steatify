/**
 * Helpers to normalize Steam community announcements and detect which posts
 * represent actual game updates / patches / hotfixes vs general announcements.
 */

const UPDATE_TITLE_RE =
  /\b(patch|update|updated|hotfix|hot-fix|changelog|change log|release notes|patch notes|bug ?fix(?:es)?|fix(?:es|ed)?\b|build\s*\d+|b\d{2,}|v?\d+\.\d+(?:\.\d+)?|unstable|beta\s+branch|maintenance|rebalance|season\s+\d+|expansion|dlc|actualizaci[oó]n|parche|notas del parche|correcci[oó]n(?:es)?|versi[oó]n)\b/i;

const UPDATE_BODY_RE =
  /\b(patch notes|release notes|changelog|bug ?fix(?:es)?|hotfix|fixed an issue|fixed a bug|now available|update \d+|version \d+\.\d+|build \d+|notas del parche|correcci[oó]n de errores|se ha actualizado)\b/i;

const NON_UPDATE_TITLE_RE =
  /\b(sale|discount|wishlist|merch|plushie|soundtrack giveaway|contest|sweepstakes|vote for|nominate|steam awards|trailer|teaser|bundle|free weekend|offer|rebaja|oferta|descuento|sorteo|concurso)\b/i;

const UPDATE_TAGS = new Set(['patchnotes', 'patch', 'update', 'hotfix']);

export function isGameUpdatePost(title: string, summary?: string | null, tags?: string[]): boolean {
  if (tags?.some((t) => UPDATE_TAGS.has(t.toLowerCase()))) return true;
  if (UPDATE_TITLE_RE.test(title)) return true;
  if (NON_UPDATE_TITLE_RE.test(title)) return false;
  if (summary && UPDATE_BODY_RE.test(summary)) return true;
  return false;
}

/**
 * Strip Steam BBCode / HTML / clan image placeholders and collapse whitespace
 * into a concise plain-text snippet suitable for cards and feeds.
 */
export function cleanSteamNewsText(raw?: string | null, maxLen = 260): string {
  if (!raw) return '';
  let text = raw
    .replace(/\{STEAM_CLAN_IMAGE\}\S*/gi, ' ')
    .replace(/\[img\][\s\S]*?\[\/img\]/gi, ' ')
    .replace(/\[previewyoutube=[^\]]*\][\s\S]*?\[\/previewyoutube\]/gi, ' ')
    .replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, '$1')
    .replace(/\[\*\]/g, ' • ')
    .replace(/\[\/?(?:h[1-6]|b|i|u|strike|spoiler|quote|code|list|olist|table|tr|td|th|noparse|url|p|hr|doclink|dynamiclink)[^\]]*\]/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length > maxLen) {
    text = text.slice(0, maxLen).replace(/\s+\S*$/, '').trimEnd() + '…';
  }
  return text;
}

export function countSinceDate(
  items: ReadonlyArray<{ publishedAt: Date; isUpdate: boolean }>,
  since: Date | null,
  onlyUpdates = true,
): number {
  if (!since) return 0;
  const cutoff = since.getTime();
  let count = 0;
  for (const item of items) {
    if (onlyUpdates && !item.isUpdate) continue;
    if (item.publishedAt.getTime() > cutoff) count += 1;
  }
  return count;
}
