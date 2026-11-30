import { jsPDF } from 'jspdf';
import { readExportProse, type ExportProse } from '@/src/lib/exportProse';
import type { Chapter } from '@/src/types';

interface TextStyle { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; }
interface Run extends TextStyle { text: string; }
const paragraphTags = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'li']);

export async function buildManuscriptPdf(title: string, chapters: Pick<Chapter, 'title' | 'content'>[]) {
  const doc = new jsPDF();
  const pageHeight = doc.internal.pageSize.height;
  const pageWidth = doc.internal.pageSize.width;
  const margin = 25.4;
  const right = pageWidth - margin;
  const lineHeight = 7;
  let y = margin;

  doc.setFont('times', 'normal');
  doc.setFontSize(24);
  doc.text(title, pageWidth / 2, y + 40, { align: 'center' });
  doc.setFontSize(14);
  doc.text('A Novel Manuscript', pageWidth / 2, y + 55, { align: 'center' });
  doc.addPage();

  const ensureRoom = (height = 0) => {
    if (y + height <= pageHeight - margin) return;
    doc.addPage();
    y = margin;
  };

  const renderRuns = (runs: Run[], indent: number, marker: string, preformatted: boolean) => {
    ensureRoom();
    const left = margin + Math.min(indent * 6, (right - margin) / 2);
    let x = left;
    const nextLine = () => {
      x = left;
      y += lineHeight;
      ensureRoom();
    };
    doc.setFontSize(11);
    doc.setFont('times', 'normal');
    if (marker) {
      doc.text(marker, x, y);
      x += doc.getTextWidth(marker);
    }
    for (const run of runs) {
      const fontStyle = run.bold ? (run.italic ? 'bolditalic' : 'bold') : (run.italic ? 'italic' : 'normal');
      doc.setFont('times', fontStyle);
      for (const token of run.text.split(/(\n|[^\S\n]+)/)) {
        if (!token) continue;
        if (token === '\n') {
          nextLine();
          continue;
        }
        const width = doc.getTextWidth(token);
        if (token.trim() === '') {
          if (x > left || preformatted) x += width;
          continue;
        }
        if (x + width > right && x > left) nextLine();
        doc.text(token, x, y);
        if (run.underline) doc.line(x, y + 0.7, x + width, y + 0.7);
        if (run.strike) doc.line(x, y - 1.2, x + width, y - 1.2);
        x += width;
      }
    }
    y += lineHeight + 4;
  };

  function renderProse(nodes: ExportProse[], indent = 0, marker = { text: '' }, inherited: TextStyle = {}, preformatted = false) {
    let runs: Run[] = [];
    const flush = () => {
      if (runs.some(run => run.text.trim())) {
        renderRuns(runs, indent, marker.text, preformatted);
        marker.text = '';
      }
      runs = [];
    };
    const visit = (node: ExportProse, style: TextStyle) => {
      if (typeof node === 'string') {
        runs.push({ ...style, text: preformatted ? node : node.replace(/\s+/g, ' ') });
        return;
      }
      const { tag, children } = node;
      if (tag === 'br') {
        runs.push({ ...style, text: '\n' });
      } else if (tag === 'hr') {
        flush();
        ensureRoom(lineHeight);
        doc.line(pageWidth / 2 - 10, y, pageWidth / 2 + 10, y);
        y += lineHeight;
      } else if (tag === 'ol' || tag === 'ul') {
        flush();
        let number = node.start ?? 1;
        for (const item of children) {
          if (typeof item !== 'string' && item.tag === 'li') {
            renderProse(item.children, indent + 1, { text: tag === 'ol' ? `${number++}. ` : '• ' }, style);
          }
        }
      } else if (tag === 'blockquote' || paragraphTags.has(tag)) {
        flush();
        const quote = tag === 'blockquote';
        renderProse(children, indent + Number(quote), marker, {
          ...style,
          bold: style.bold || /^h[1-6]$/.test(tag),
          italic: style.italic || quote,
        }, tag === 'pre');
      } else {
        const nextStyle: TextStyle = {
          bold: style.bold || tag === 'strong',
          italic: style.italic || tag === 'em',
          underline: style.underline || tag === 'u',
          strike: style.strike || tag === 's',
        };
        for (const child of children) visit(child, nextStyle);
      }
    };
    for (const node of nodes) visit(node, inherited);
    flush();
  }

  for (const [index, chapter] of chapters.entries()) {
    ensureRoom(20);
    doc.setFontSize(18);
    doc.setFont('times', 'bold');
    doc.text(chapter.title || `Chapter ${index + 1}`, margin, y);
    y += 12;
    renderProse(readExportProse(chapter.content || ''));
    y += 10;
    // Beri kesempatan browser mengecat indikator ekspor pada naskah panjang.
    if ((index & 7) === 7) await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  return doc;
}
