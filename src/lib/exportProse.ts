import { parseFragment, type DefaultTreeAdapterTypes } from 'parse5';

const proseTags = [
  'p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'li',
  'pre', 'code', 'br', 'hr', 'strong', 'em', 'u', 's', 'a',
] as const;
type ProseTag = (typeof proseTags)[number];
type Alignment = 'left' | 'center' | 'right' | 'justify';

export type ExportProse = string | {
  tag: ProseTag;
  children: ExportProse[];
  href?: string;
  start?: number;
  alignment?: Alignment;
};

const allowedTags: ReadonlySet<string> = new Set(proseTags);
const discardContent = new Set([
  'script', 'style', 'template', 'noscript', 'head', 'title', 'link', 'meta', 'base',
  'iframe', 'frame', 'frameset', 'object', 'embed', 'img', 'picture', 'source',
  'audio', 'video', 'track', 'canvas', 'form', 'input', 'textarea', 'select', 'button',
]);
const aliases = new Map([['b', 'strong'], ['i', 'em'], ['strike', 's'], ['del', 's']]);
const alignedTags = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function isProseTag(tag: string): tag is ProseTag {
  return allowedTags.has(tag);
}

function webLink(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  } catch {
    // Tautan relatif tidak mempunyai tujuan yang sama di berkas EPUB.
  }
  return undefined;
}

function textAlignment(style: string | undefined): Alignment | undefined {
  const value = style?.split(';').reverse().map(declaration => declaration.trim().toLowerCase())
    .find(declaration => /^text-align\s*:/.test(declaration))
    ?.split(':')[1]?.trim();
  if (value === 'left' || value === 'center' || value === 'right' || value === 'justify') return value;
  return undefined;
}

/** Ubah HTML naskah menjadi data prosa. Parser ini tidak membuat node browser. */
export function readExportProse(html: string): ExportProse[] {
  const visit = (node: DefaultTreeAdapterTypes.ChildNode, output: ExportProse[]) => {
    if ('value' in node) {
      output.push(node.value);
      return;
    }
    if (!('tagName' in node) || node.namespaceURI !== 'http://www.w3.org/1999/xhtml' ||
        discardContent.has(node.tagName) || node.attrs.some(attr => attr.name === 'hidden')) return;

    const tag = aliases.get(node.tagName) ?? node.tagName;
    const attr = (name: string) => node.attrs.find(item => item.name === name && !item.namespace)?.value;
    const href = tag === 'a' ? webLink(attr('href')) : undefined;
    if (!isProseTag(tag) || (tag === 'a' && !href)) {
      for (const child of node.childNodes) visit(child, output);
      return;
    }

    const element: Exclude<ExportProse, string> = { tag, children: [] };
    if (href) element.href = href;
    if (tag === 'ol') {
      const value = attr('start');
      const start = Number(value);
      if (value && /^-?\d+$/.test(value) && Number.isSafeInteger(start)) element.start = start;
    }
    if (alignedTags.has(tag)) element.alignment = textAlignment(attr('style'));
    for (const child of node.childNodes) visit(child, element.children);
    output.push(element);
  };

  const prose: ExportProse[] = [];
  for (const node of parseFragment(html, { scriptingEnabled: false }).childNodes) visit(node, prose);
  return prose;
}

export function escapeXml(input: string): string {
  return input
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function writeProseXhtml(prose: ExportProse[]): string {
  return prose.map(node => {
    if (typeof node === 'string') return escapeXml(node);
    if (node.tag === 'br' || node.tag === 'hr') return `<${node.tag} />`;
    const text = writeProseXhtml(node.children);
    if (node.tag === 'u') return `<span style="text-decoration: underline">${text}</span>`;
    if (node.tag === 's') return `<span style="text-decoration: line-through">${text}</span>`;
    const href = node.href ? ` href="${escapeXml(node.href)}"` : '';
    const start = node.start === undefined ? '' : ` start="${node.start}"`;
    const alignment = node.alignment ? ` style="text-align: ${node.alignment}"` : '';
    return `<${node.tag}${href}${start}${alignment}>${text}</${node.tag}>`;
  }).join('');
}
