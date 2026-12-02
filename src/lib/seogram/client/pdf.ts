export interface PdfReportSection {
  heading: string;
  lines: string[];
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars = 88): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export function buildSimplePdfBlob(title: string, subtitle: string, sections: PdfReportSection[]): Blob {
  const pageLines: { text: string; size: number; bold?: boolean }[] = [
    { text: title, size: 16, bold: true },
    { text: subtitle, size: 10 },
    { text: `Generated: ${new Date().toLocaleString()}`, size: 9 },
    { text: '', size: 10 },
  ];

  for (const section of sections) {
    pageLines.push({ text: section.heading, size: 12, bold: true });
    for (const raw of section.lines) {
      for (const wrapped of wrapLine(raw, 90)) {
        pageLines.push({ text: wrapped, size: 10 });
      }
    }
    pageLines.push({ text: '', size: 8 });
  }

  // Split into pages (max ~48 lines per page)
  const pages: typeof pageLines[] = [];
  for (let i = 0; i < pageLines.length; i += 48) {
    pages.push(pageLines.slice(i, i + 48));
  }
  if (pages.length === 0) pages.push([{ text: title, size: 16, bold: true }]);

  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesId = addObj(''); // placeholder

  const pageIds: number[] = [];
  for (const lines of pages) {
    const streamParts = ['BT', '50 760 Td'];
    let yOffset = 0;
    for (const line of lines) {
      const fontRef = line.bold ? '/F2' : '/F1';
      const step = line.size + 5;
      if (yOffset > 0) streamParts.push(`0 -${step} Td`);
      streamParts.push(`${fontRef} ${line.size} Tf`);
      streamParts.push(`(${escapePdfText(line.text)}) Tj`);
      yOffset += step;
    }
    streamParts.push('ET');
    const stream = streamParts.join('\n');
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function downloadPdfReport(filename: string, title: string, subtitle: string, sections: PdfReportSection[]) {
  const blob = buildSimplePdfBlob(title, subtitle, sections);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
