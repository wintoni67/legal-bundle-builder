(function () {
  'use strict';

  const lib = window.PDFLib;
  const { PDFDocument, PDFName, PDFDict, PDFArray, PDFStream, PDFObjectCopier,
    PDFHexString, StandardFonts, rgb, PageSizes } = lib;
  const key = PDFName.of;
  const PER_PAGE = 14;
  const [W, H] = PageSizes.A4;
  const navy = rgb(.065, .147, .255), blue = rgb(.12, .30, .58);
  const ink = rgb(.12, .17, .25), grey = rgb(.30, .37, .46);
  const rule = rgb(.80, .84, .90), white = rgb(1, 1, 1);

  // All screens, the CSV and the PDF count the contents sheets in the same way.
  function plan({ docs }) {
    const tocPages = Math.ceil(docs.length / PER_PAGE);
    let total = tocPages;
    const rows = docs.map(({ pages }) => {
      const start = total + 1, end = total += pages;
      return { start, end, range: start === end ? String(start) : start + '–' + end };
    });
    return { tocPages, total, rows };
  }

  function documentDate(date) {
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    return [+day, months[+month - 1], year].join(' ');
  }

  function visibleArea(page) {
    const crop = page.getCropBox(), media = page.getMediaBox();
    const x = Math.max(crop.x, media.x), y = Math.max(crop.y, media.y);
    const w = Math.min(crop.x + crop.width, media.x + media.width) - x;
    const h = Math.min(crop.y + crop.height, media.y + media.height) - y;
    const angle = ((page.getRotation().angle % 360) + 360) % 360;
    return { x, y, w, h, angle };
  }

  // Read the same list at import and on export. The display state of widgets,
  // markup and optional layers needs a renderer, not a copy of the base stream.
  function needsRaster(source, index) {
    try {
      if (source.catalog.has(key('OCProperties'))) return true;
      const page = source.getPage(index);
      const { w, h, angle } = visibleArea(page);
      if (!(w > 0 && h > 0 && angle % 90 === 0)) return true;
      const annots = page.node.Annots();
      for (let i = 0; i < (annots?.size() || 0); i++) {
        const annot = annots.lookup(i, PDFDict);
        if (annot.lookup(key('Subtype')) !== key('Link') || annot.has(key('AP'))) return true;
      }
      const stream = page.node.Contents();
      if (stream instanceof PDFArray) {
        for (let i = 0; i < stream.size(); i++) {
          const part = stream.lookup(i);
          if (!(part instanceof PDFStream)) return true;
          // For multi-stream pages pdf-lib must join the decoded operators.
          // Let the preview renderer handle predictor/codec-specific parameters.
          if (stream.size() > 1 && part.dict.has(key('DecodeParms'))) return true;
        }
      } else if (stream && !(stream instanceof PDFStream)) return true;
      return false;
    } catch {
      return true;
    }
  }

  function layout(w, h) {
    const [width, height] = w > h ? [H, W] : [W, H];
    const bottom = 49;
    const scale = Math.min((width - 20) / w, (height - bottom - 10) / h);
    return { width, height, scale, left: (width - w * scale) / 2,
      base: bottom + (height - bottom - 10 - h * scale) / 2 };
  }

  // Readers treat a page's streams as one program. A trailing comment, path or
  // unmatched graphics save can otherwise swallow or transform the footer. Put
  // each source page in its own vector Form XObject, with a separate clip and
  // graphics state. Reuse encoded data for ordinary single-stream pages.
  function sourceForm(ctx, contents, props, copier) {
    if (!(contents instanceof PDFArray) || contents.size() === 1) {
      const stream = contents instanceof PDFArray ? contents.lookup(0) : contents;
      for (const name of ['Filter', 'DecodeParms']) {
        if (stream.dict.has(key(name))) props[name] = copier.copy(stream.dict.get(key(name)));
      }
      return ctx.stream(stream.getContents(), props);
    }
    // Join the streams, preserving graphics state across parts. Bound the
    // additional decoded operator buffer, which does not include linked images.
    const parts = [];
    let size = 0;
    for (let i = 0; i < contents.size(); i++) {
      const reader = lib.decodePDFRawStream(contents.lookup(i));
      let chunk;
      do {
        chunk = reader.getBytes(65536);
        size += chunk.length;
        if (size > 32 * 1024 * 1024) throw new Error('The drawing commands on a page exceed 32 MiB. Export a simplified PDF copy.');
        if (chunk.length) parts.push(chunk.slice());
      } while (chunk.length === 65536);
      parts.push(Uint8Array.of(10));
      size++;
    }
    const data = new Uint8Array(size);
    let off = 0;
    for (const part of parts) {data.set(part, off); off += part.length;}
    return ctx.flateStream(data, props);
  }

  function vectorSheet(out, srcPage, copier) {
    const { x, y, w, h, angle } = visibleArea(srcPage);
    const rotated = angle === 90 || angle === 270;
    const { width, height, scale: s, left: l, base: b } = rotated ? layout(h, w) : layout(w, h);
    const matrix = {
      0:   [s, 0, 0, s, l - x*s, b - y*s],
      90:  [0, -s, s, 0, l - y*s, b + (x+w)*s],
      180: [-s, 0, 0, -s, l + (x+w)*s, b + (y+h)*s],
      270: [0, s, -s, 0, l + (y+h)*s, b - x*s]
    }[angle];
    const page = out.addPage([width, height]), ctx = out.context;
    const source = srcPage.node, contents = source.Contents();
    if (!contents || (contents instanceof PDFArray && !contents.size())) return page;
    const resources = source.Resources();
    const form = sourceForm(ctx, contents, {
      Type: 'XObject', Subtype: 'Form', BBox: [x,y,x+w,y+h],
      Resources: resources ? copier.copy(resources) : {},
      Group: source.has(key('Group')) ? copier.copy(source.get(key('Group'))) : undefined
    }, copier);
    const ref = page.node.newXObject('Evidence', ctx.register(form));
    page.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(...matrix),
      lib.drawObject(ref), lib.popGraphicsState());
    return page;
  }

  async function imageSheet(out, image) {
    // Finish encoding now so a large stack of scans does not retain every
    // decompressed bitmap until the final save.
    await image.embed();
    const { width, height, scale, left, base } = layout(image.width, image.height);
    const page = out.addPage([width, height]);
    page.drawImage(image, { x: left, y: base, width: image.width * scale, height: image.height * scale });
    return page;
  }

  async function canvasBytes(canvas) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    canvas.width = canvas.height = 1;
    if (!blob) throw new Error('The image is too large for this browser. Try a smaller copy.');
    return new Uint8Array(await blob.arrayBuffer());
  }

  // Plain greyscale and RGB JPEGs can be included without resampling. Use the
  // browser decoder for EXIF orientation, colour profiles and CMYK conversions.
  function simpleJpeg(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let p = 2; p + 10 <= bytes.length && bytes[p] === 255;) {
      const marker = bytes[p + 1];
      if ([192, 193, 194].includes(marker)) return bytes[p + 4] === 8 && [1, 3].includes(bytes[p + 9]);
      if (![224, 196, 219, 221].includes(marker)) return false;
      p += 2 + view.getUint16(p + 2);
    }
    return false;
  }

  async function embedImage(out, doc) {
    if (doc.type === 'jpg' && simpleJpeg(doc.bytes)) return out.embedJpg(doc.bytes.slice());
    if (typeof document === 'undefined') return doc.type === 'png' ? out.embedPng(doc.bytes) : out.embedJpg(doc.bytes);
    const blob = new Blob([doc.bytes], { type: doc.type === 'png' ? 'image/png' : 'image/jpeg' });
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const c = document.createElement('canvas');
    try {
      c.width = bitmap.width;
      c.height = bitmap.height;
      c.getContext('2d').drawImage(bitmap, 0, 0);
    } finally {
      bitmap.close();
    }
    return out.embedPng(await canvasBytes(c));
  }

  function label(page, font, text, size, x, y, color, right = false) {
    if (right) x -= font.widthOfTextAtSize(text, size);
    page.drawText(text, { font, size, x, y, color });
  }

  function divide(page, y, margin, color = rule, thickness = .65) {
    page.drawLine({ start: { x: margin, y }, end: { x: page.getWidth() - margin, y }, color, thickness });
  }

  // Wrap at word boundaries first, splitting a long unbroken filename only
  // when needed. Preserve the full title, including non-WinAnsi characters.
  function wrap(text, maxWidth, measure) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      if (measure(word) <= maxWidth) {
        if (line && measure(line + ' ' + word) > maxWidth) {
          lines.push(line);
          line = '';
        }
        line += (line ? ' ' : '') + word;
      } else {
        // Long case references can fill the remainder of a partly occupied
        // line. Reserving a whole line for a short prefix forced tiny type.
        if (line) line += ' ';
        const parts = typeof Intl.Segmenter === 'function'
          ? Array.from(new Intl.Segmenter().segment(word), item => item.segment) : Array.from(word);
        for (const part of parts) {
          if (line && measure(line + part) > maxWidth) {
            lines.push(line.trimEnd());
            line = '';
          }
          line += part;
        }
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  async function cell(page, font, value, x, center, width, size, lineLimit, color) {
    const text = value.replace(/\s+/g, ' ').trim();
    if (!text) return;
    let measure, canvas, context, family;
    try {
      font.encodeText(text);
      // Standard font drawing uses Tj without pair positioning. Measure the
      // individual advances so repeated kerning pairs also fit the column.
      const widths = new Map();
      measure = t => {
        let width = 0;
        for (const ch of t) {
          if (!widths.has(ch)) widths.set(ch, font.widthOfTextAtSize(ch, 1));
          width += widths.get(ch);
        }
        return width;
      };
    } catch {
      canvas = document.createElement('canvas');
      context = canvas.getContext('2d');
      family = font.name === StandardFonts.TimesRoman ? 'Georgia, serif' : 'Arial, sans-serif';
      context.font = '64px ' + family;
      measure = t => context.measureText(t).width / 64;
    }
    const limit = width - 2;
    let lines = [text];
    if (lineLimit === 1) size = Math.min(size, limit / measure(text));
    else {
      while ((lines = wrap(text, limit / size, measure)).length > lineLimit ||
          (lines.length === 3 && size > 9.2)) size *= .94;
    }
    const rowHeight = 1.17 * size;
    let y = center - size * .34 + (lines.length - 1) * rowHeight / 2;
    for (const line of lines) {
      if (!canvas) label(page, font, line, size, x, y, color);
      else {
        const factor = 5, height = size * 1.6;
        canvas.width = Math.ceil(width * factor);
        canvas.height = Math.ceil(height * factor);
        context.font = (size * factor) + 'px ' + family;
        context.fillStyle = color === navy ? '#112540' : color === blue ? '#1f4c94' : '#1e2b40';
        context.fillText(line, factor, size * factor * 1.12, limit * factor);
        const image = await page.doc.embedPng(await canvasBytes(canvas));
        await image.embed();
        page.drawImage(image, { x: x - 1, y: y - .48 * size, width, height });
      }
      y -= rowHeight;
    }
  }

  function link(page, rect, dest) {
    const { context } = page.doc;
    page.node.addAnnot(context.register(context.obj({
      Type: 'Annot', Subtype: 'Link', Rect: rect, Border: [0, 0, 0], Dest: [dest.ref, 'Fit']
    })));
  }

  function bookmarks(out, entries) {
    const ctx = out.context, root = ctx.nextRef();
    const refs = entries.map(() => ctx.nextRef());
    ctx.assign(root, ctx.obj({ Type: 'Outlines', Count: entries.length, First: refs[0], Last: refs[refs.length - 1] }));
    entries.forEach(({ title, page }, index) => {
      ctx.assign(refs[index], ctx.obj({
        Title: PDFHexString.fromText(title), Parent: root, Dest: [page.ref, 'Fit'],
        Prev: refs[index - 1], Next: refs[index + 1]
      }));
    });
    out.catalog.set(key('Outlines'), root);
  }

  async function footer(page, fonts, id, num, total, contentsPage) {
    divide(page, 40, 36);
    page.drawRectangle({ x: 36, y: 17, width: 2, height: 11, color: blue });
    await cell(page, fonts.bold, id, 45, 22.5, 240, 9.2, 1, navy);
    label(page, fonts.bold, 'Page ' + num + ' of ' + total, 9.2, page.getWidth() - 36, 19.5, navy, true);
    if (contentsPage) link(page, [36, 11, 157, 35], contentsPage);
  }

  async function contents(page, fonts, bundle, pagination, sheet) {
    const { regular, bold, title } = fonts;
    const { docs, name } = bundle, { tocPages, rows, total } = pagination;
    const n = docs.length, end = W - 44;
    divide(page, 797, 44, navy, 2.1);
    label(page, bold, 'EVIDENCE BUNDLE', 9.7, 44, 772, blue);
    label(page, regular, n + (n === 1 ? ' document' : ' documents') + '    /    ' + total + ' pages',
      9.7, end, 772, grey, true);
    await cell(page, title, name, 44, 717, W - 88, 30, 2, navy);
    label(page, bold, 'Table of contents', 15, 44, 655, navy);
    if (tocPages > 1) label(page, regular, (sheet + 1) + ' of ' + tocPages, 10, end, 655, grey, true);
    page.drawRectangle({ x: 44, y: 604, width: W - 88, height: 31, color: navy });
    const titleX = docs.some(d => d.id.length > 9) ? 147 : 119;
    for (const [text, x] of [['ID', 56], ['DOCUMENT', titleX], ['DATE', 384]]) {
      label(page, bold, text, 8.5, x, 616.5, white);
    }
    label(page, bold, 'PAGES', 8.5, end - 12, 616.5, white, true);
    const first = sheet * PER_PAGE;
    const bounds = [];
    for (let i = first; i < Math.min(n, first + PER_PAGE); i++) {
      const doc = docs[i], y = 604 - 38 * (i - first + 1);
      await cell(page, bold, doc.id, 56, y + 19, titleX - 66, 10.3, 1, blue);
      await cell(page, regular, doc.title, titleX, y + 19, 368 - titleX, 10.5, 3, ink);
      label(page, regular, documentDate(doc.date), 10.1, 384, y + 15.5, grey);
      label(page, bold, rows[i].range, 10.1, end - 12, y + 15.5, navy, true);
      divide(page, y, 44);
      bounds.push([44, y, end, y + 38]);
    }
    await footer(page, fonts, 'Contents', sheet + 1, total);
    return bounds;
  }

  async function build(bundle, onProgress = () => {}) {
    const { docs, name } = bundle, pagination = plan(bundle);
    const { total, tocPages } = pagination;
    if (!docs.length) throw new Error('Add a document before exporting.');
    if (new Set(docs.map(d => d.id)).size !== docs.length ||
        docs.some(d => !d.id?.trim() || !d.title?.trim() || !Number.isInteger(d.pages) || d.pages < 1)) {
      throw new Error('Check document identifiers, titles and page counts before exporting.');
    }
    const out = await PDFDocument.create();
    out.setTitle(name);
    out.setCreator('Folio');
    out.setProducer('Folio / pdf-lib');
    const fonts = {
      regular: out.embedStandardFont(StandardFonts.Helvetica),
      bold: out.embedStandardFont(StandardFonts.HelveticaBold),
      title: out.embedStandardFont(StandardFonts.TimesRoman)
    };
    const rectangles = [], sections = [], toc = [];
    let done = 0, lastYield = Date.now();
    async function progress() {
      onProgress(++done, total);
      if (Date.now() - lastYield >= 50) {
        await new Promise(resolve => setTimeout(resolve, 0));
        lastYield = Date.now();
      }
    }
    for (let i = 0; i < tocPages; i++) {
      const page = out.addPage(PageSizes.A4);
      toc.push(page);
      rectangles.push(...await contents(page, fonts, bundle, pagination, i));
      await progress();
    }
    sections.push({ title: 'Table of contents', page: toc[0] });
    for (const [i, doc] of docs.entries()) {
      const contentsPage = toc[Math.floor(i / PER_PAGE)];
      try {
        const src = doc.type === 'pdf' ? await PDFDocument.load(doc.bytes, { updateMetadata: false }) : null;
        if (doc.pages !== (src ? src.getPageCount() : 1)) {
          throw new Error('The page count changed. Check the source and re-import it.');
        }
        const copier = src && PDFObjectCopier.for(src.context, out.context);
        for (let j = 0; j < doc.pages; j++) {
          let page;
          if (!src) page = await imageSheet(out, await embedImage(out, doc));
          else if (needsRaster(src, j)) {
            const png = await window.FolioRaster(doc, j + 1);
            page = await imageSheet(out, await out.embedPng(png));
          } else page = vectorSheet(out, src.getPage(j), copier);
          if (!j) {
            sections.push({ title: doc.id + '  ' + doc.title, page });
            link(contentsPage, rectangles[i], page);
          }
          await footer(page, fonts, doc.id, done + 1, total, contentsPage);
          await progress();
        }
      } catch (error) {
        throw new Error(doc.id + ' (' + doc.name + ') could not be assembled. ' +
          'Check the source or import a fresh PDF or image copy. ' + error.message);
      }
    }
    if (out.getPageCount() !== total) throw new Error('Page count mismatch. Export stopped.');
    bookmarks(out, sections);
    return out.save({ updateFieldAppearances: false });
  }

  window.FolioPDF = { plan, build, needsRaster };
})();
