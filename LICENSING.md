# Folio 1.2.2 · Licensing notes

Folio’s original code and accompanying documentation are licensed under the [MIT License](LICENSE). Copyright (c) 2026 Dmytro Kotenko.

Third-party components retain their own terms. The standalone HTML includes the Folio licence and third-party notices under **Help → Software notices**. Keep these notices with redistributed copies. The licence covers the software and does not grant rights to documents that users import.

## Scope

This inventory describes the dependency review carried out for 1.1.2. The dependency versions and upstream licence texts are unchanged in 1.2.2. The npm package is marked private to prevent accidental publication to the npm registry.

## What the HTML contains

The full third-party notices are accessible offline from **Help → Software notices**. The builder embeds the top-level LICENSE file, then collects upstream files from the installed packages and additional attributions from `src/vendor-notices.txt`. The inventory below covers the shipped browser application.

| Component | Notices and handling |
| --- | --- |
| PDF.js 5.6.205 | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). The main bundle and worker retain their upstream headers. A change notice in the worker and software notices identifies the classic-worker adaptation for offline use. |
| PDF.js resources | Adobe character maps, Foxit/PDFium fonts and Liberation Sans (SIL Open Font License 1.1). The build carries the upstream notices for these files and the JBIG2, OpenJPEG and qcms WebAssembly components and their wrappers. These include BSD-style, MIT-style and Apache terms. |
| [pdf-lib 1.17.1](https://github.com/Hopding/pdf-lib/blob/v1.17.1/LICENSE.md) | MIT. Its prebuilt distribution also credits Apache-licensed Mozilla and Glyph & Cog stream decoders, Microsoft helpers, base64-arraybuffer and [PDFKit](https://github.com/foliojs/pdfkit/blob/master/LICENSE). |
| Code and data used through pdf-lib | MIT notices for UPNG, [standard-fonts and the original afm project](https://github.com/Hopding/standard-fonts#original-repos-license), plus Adobe font metric notices. Pako includes both MIT and [zlib](https://www.zlib.net/zlib_license.html) material. The installed tslib dependency supplies a 0BSD notice, distinct from the Microsoft header in the prebuilt pdf-lib file. |
| Lucide 1.8.0 | Selected SVG icons. The upstream licence includes ISC terms for Lucide and an MIT notice for the listed Feather-derived icons. Both are retained. |

The supplied synthetic review PDFs are test inputs and are excluded from the browser application. The builder also checks for required attribution markers and sorted resource inputs.

## Development and audit limits

Playwright and playwright-core (Apache 2.0) are test tools. Optional Node canvas, stream and platform dependencies are recorded in the npm lockfile. They are outside the delivered browser runtime. The optional Python and Poppler tools for generating fixtures and checking outputs are installed separately. No browser, package cache, Python runtime or Poppler executable is shipped.

This is a review of the locked npm packages, upstream notice files and the components included by the build. It does not determine ownership, patent exposure or the full provenance of every derived asset. Review those matters before a wider release, particularly rights in inherited font metric data. Recheck licences whenever dependencies, fonts or bundled resources change. Keep the full notices with any redistribution.

