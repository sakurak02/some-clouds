// Small, dependency-free HTML inspection for this static site's generated HTML.
export const decode = value => String(value ?? '').replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (_, entity) => {
  if (entity[0] === '#') return String.fromCodePoint(entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)));
  return ({ amp:'&', quot:'"', apos:"'", lt:'<', gt:'>' })[entity.toLowerCase()];
});
export const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
export function attributes(tag) {
  const attrs = {};
  const source = tag.replace(/^<\/?[\w:-]+/, '').replace(/\/?\s*>$/, '');
  for (const m of source.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}
const voids = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
export function parseHTML(html) {
  const root = { tag:'#document', attrs:{}, children:[], hidden:false };
  const stack = [root];
  const tokens = /<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<\/?[a-z][^>]*>/gi;
  let last = 0;
  for (const m of html.matchAll(tokens)) {
    if (m.index > last) stack.at(-1).children.push({ tag:'#text', value:decode(html.slice(last,m.index)), hidden:stack.at(-1).hidden });
    last = m.index + m[0].length;
    if (m[0].startsWith('<!--')) continue;
    const tag = m[0].match(/^<\/?([\w:-]+)/)[1].toLowerCase();
    if (m[0].startsWith('</')) {
      const i = stack.findLastIndex(n => n.tag === tag);
      if (i > 0) stack.splice(i);
      continue;
    }
    const opening = m[1] ? m[0].slice(0,m[0].indexOf('>')+1) : m[0];
    const attrs = attributes(opening);
    const node = { tag, attrs, children:[], raw:m[0], hidden:stack.at(-1).hidden || Object.hasOwn(attrs,'hidden') };
    stack.at(-1).children.push(node);
    if (!m[1] && !voids.has(tag) && !m[0].endsWith('/>')) stack.push(node);
  }
  if (last < html.length) stack.at(-1).children.push({ tag:'#text', value:decode(html.slice(last)), hidden:stack.at(-1).hidden });
  return root;
}
export function elements(root, tag) {
  const result = [];
  function walk(node) { if (!tag || node.tag === tag) result.push(node); for (const child of node.children ?? []) walk(child); }
  walk(root); return result;
}
export function text(root) {
  if (!root || root.hidden || ['script','style'].includes(root.tag)) return '';
  if (root.tag === '#text') return root.value;
  return (root.children ?? []).map(text).join(root.tag === 'p' ? ' ' : '').replace(/\s+/g,' ').trim();
}
export const meta = (doc, name) => elements(doc,'meta').filter(n => (n.attrs.name ?? n.attrs.property)?.toLowerCase() === name.toLowerCase());
export const links = (doc, rel) => elements(doc,'link').filter(n => (n.attrs.rel ?? '').split(/\s+/).includes(rel));
export const noindex = doc => elements(doc,'meta').some(n => /^(robots|googlebot)$/i.test(n.attrs.name ?? '') && /\b(noindex|none)\b/i.test(n.attrs.content ?? ''));
