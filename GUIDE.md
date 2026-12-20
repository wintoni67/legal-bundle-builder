# Using and testing Folio 1.2.2

[Back to the portfolio](README.md)

Open the root **index.html** in desktop Chrome or Microsoft Edge. It works offline. The template under `src/` needs a build.

Folio helps a caseworker keep an evidence index, a paginated PDF and the list of unresolved references consistent. The three tabs show the same case. Everything stays in the tab until you download a copy. Keep the original files separately.

## Try Ellis v Northline Fibre

The fictional case concerns a £36 charge after a £29 broadband promotion. Start with **Validation**. Eight entries produce four findings and 12 bundle pages.

1. Read E07. Change its index date from 17 to **18 March 2025**. Check the duplicate against the March bill and remove **E08**, keeping **E03**. An immediate Undo is available.
2. The index should now show seven documents. Page 1 is the linked contents page. The evidence runs from pages 2 to 11. The response E07 is on page 11.
3. Read the second page of E06, which is bundle page 10. The missing E09 sales email is listed there. Choose **Follow-up note** and enter “Request the original sales email dated 20 January”. This leaves the reference open.
4. E05 still needs a visual check. Open **Export bundle**. The examples in `samples/` show this two-finding state. The optional review report includes the follow-up. The PDF and evidence index omit it.
5. To try a visual check on a separate copy, save, verify and reopen the project. Compare E05 with E03. Check the £36 amount, 7 March 2025 date and reference 475261. On E05 choose **Review image**, tick **Manually checked**, optionally record the basis and choose **Save check**. One finding stays open. Save, verify and reopen the new copy to inspect the status. **Reopen check** returns E05 to the open list and retains its note.
6. To explore ID changes on a disposable copy, propose changing E07 to E09. The preview identifies the effect on E06. Cancel returns to the draft, where you can discard the edit. A matching ID cannot establish that a file is the missing email. **Bundles → Load demo case** reloads the original example.

## Working with documents

Use fictional material for this portfolio exercise. The instructions below describe the offline application.

- Choose **Bundles → New bundle** before importing a separate set of files. Import or drop PDF, JPEG or PNG files. Review any skipped items. The demo badge identifies known fictional originals and can appear in a mixed project containing private documents.
- Select a row to preview pages. Expand, zoom or press the percentage to fit. Keyboard controls retain focus across page and zoom changes. At an endpoint, focus moves to the enabled control in the opposite direction.
- **Edit details** sets the title, evidence ID, date and description. Pressing Save on a change affecting a citation shows the entries and the links it would break or create. Use **Confirm ID change** only after checking the source. Other entries and original files stay unchanged. Duplicate IDs are refused. A missing ID blocks export. If an ID change affects no detected link, saving applies it straight away.
- **Validation** separates blocking errors, byte-identical files, points for human review and completed visual checks. A numbered gap may be intentional. A missing reference identifies a specific unmatched ID. Folio reserves detected targets when allocating new IDs across a batch.
- **Review image** and **Review scan** record a limited visual check on that document. The original reason stays visible. Changing the document’s ID, title, date or description reopens the check. A note alone never completes it. **Follow-up note** records a next step for one missing reference. Choose its ID first if there are several. Private review notes are excluded from reference detection.
- Notes are optional. A project can hold 2,000 review records, including up to 400 characters of text per record, measured as UTF-16 code units. References which stop being flagged retain their notes in the project. Review or remove these under **Edit details → Stored follow-ups**. If the reference becomes missing again, its retained note returns.

## Export

Choose **Export bundle**, or **Evidence index → Export index** for the index alone. Review the open items, expand the list if necessary and select a finding to return to it. Fix blocking ID errors before export. A draft with review items can still be downloaded. Filters do not change the export. All indexed copies remain included. A missing reference adds no document or placeholder.

| File | Contents |
| --- | --- |
| Bundle PDF | Contents links, bookmarks and numbered evidence pages with return links. Check rasterisation warnings, visible marks and legibility. |
| Evidence index (Excel or CSV) | One row per document with title, description, date, ID, original filename, SHA-256 digest and page mapping. |
| Optional review report (Excel or CSV) | Current findings with source, page range, any target ID, status and private note. Several missing IDs on one card produce separate rows. A clean project yields the header alone. |

The PDF and evidence index omit review notes and warnings. Descriptions are ordinary index data and **do appear** in the evidence index. The separate review report is a snapshot. It has no history, proof of identity or tamper protection. Review all files before sharing. Check the originals and any filing directions independently.

Select **Excel** to download a native .xlsx workbook. Excel can open the separate columns directly, including on machines where double-clicking comma-separated text places the whole row in one cell. No regional setting changes are needed. Each workbook has one worksheet with filters, a frozen heading row and wrapped text. Dates from 1900 onwards are sortable Excel dates. Earlier dates, IDs and page ranges are literal text. Page numbers and counts are numbers. The status colour reflects the exported snapshot. Long notes can exceed the displayed row height. Select a cell to read its entire content in the formula bar.

The writer creates a local, uncompressed ZIP containing only the required workbook parts. It never generates formula cells, macros, external links or hidden worksheets. A worksheet above the 128 MiB data limit or the Excel size limits stops the download with an explanation. Use CSV for unusually large reports. Excel files and CSVs are unencrypted.

Select **CSV** for compatibility with other tools. CSV files use UTF-8 with a byte order mark and quoted fields. Both CSV exports prefix formula-like values with an apostrophe, including those hidden behind certain whitespace and invisible characters. Import as text when possible. Spreadsheet software can reinterpret content after editing or saving. Spreadsheet edits do not update Folio.

## Manual order and date sorting

Each new or opened project starts with the order of its current entries. Changing between oldest and newest preserves the last manual order. Ties keep their relative order. A manual move, including a drag in a date-sorted list, makes the resulting sequence the new manual order. Changes to dates or IDs leave the saved sequence available.

New entries go at the end of the manual sequence. Removing one also removes it from that sequence. Immediate Undo returns it to its previous position. Restoring the order never restores deleted items or reverses metadata edits.

If sorting was the only change, returning to the original order restores the clean status. Verifying a sorted copy makes that sequence the verified order. Restoring a different manual arrangement then counts as a change. The manual sequence is held in this tab only. A project file records the order displayed at save time. Reopening or switching projects resets the manual sequence to that project's saved order.

## Save and recover

**Project copies are unencrypted.** Each `.folio` file includes full originals, metadata and private notes, including those on inactive references. Use restricted private storage. Check Downloads, automatic sync, backups and discarded copies. Exported files can also contain sensitive information.

1. Choose **Save project → Download copy**. The browser may block, cancel or redirect a download. Folio cannot confirm that writing finished.
2. Choose **Verify copy** and select the saved file. Folio compares the manifest, order, reviews, hashes and original bytes with the current project. **Copy verified** applies only to the selected matching snapshot. Changes to a note or check invalidate it.
3. If verification fails, keep the tab open and try a fresh copy. Save regularly. Retain the last known-good copy separately. Folio has no autosave. The browser may suppress leave warnings, which cannot protect against crashes.
4. Resume with **Bundles → Open project**. A failed read leaves the current bundle in place. Version 1.2.2 opens projects from 1.0, 1.1, 1.1.1, 1.1.2, 1.2 and 1.2.1. Review the metadata in a 1.0 file, which had no manifest checksum. Keep your earlier copy and verify a fresh download. The project format remains `Folio 1.2`. Opening an older project runs the current reference checks again and preserves the saved IDs.

Saving unchanged details or the same bundle name leaves the current save status, manual checks, order and available Undo in place. This also applies if you edit a value and restore it before submitting. Removing a stored follow-up changes the project and requires a new verified copy.

## Implementation and limits

- The HTML embeds PDF.js, its worker and local PDF resources, pdf-lib, selected Lucide icons and the fictional case. No upload service, analytics or remote AI is used. A content security policy restricts connections. Processing occurs in memory. Browser extensions, operating system telemetry and synchronised folders fall outside the app.
- `src/core.js` inspects copies. Web Crypto supplies SHA-256. Equal digests trigger byte comparison. The `Folio 1.2` format has a four-byte big-endian UTF-8 manifest length, the JSON manifest, its 32-byte SHA-256 digest and the ordered source bytes. Review records belong to each source item, including when two entries contain identical bytes. An empty target identifies a visual check. A named target identifies a follow-up and cannot be marked checked. Digests can detect accidental corruption. Anyone able to rewrite a project can also replace its checksums.
- Exact demo originals trigger the case badge even if an earlier version missed them. A matching title alone has no effect. Modified files may go unrecognised. A Word-like extension on a new PDF or image leads to a mismatch warning, including trailing spaces and zero-width characters. On reopening a legacy file Folio can recover an unambiguous PDF, JPEG or PNG after integrity and normal content checks. Check the recovered filename against the original.
- `src/validation.js` checks IDs, gaps, exact copies, text references and date conflicts. It recognises E, EV and EX followed by an optional hyphen, 1–6 digits and an optional letter. A bracketed ID such as [AB-23] or [AB_23] must contain a digit. E3 and E03 are distinct. An isolated [17] may refer to a paragraph or to evidence ID 17. Confirm wording such as “Exhibit 3” manually. It checks up to 4,096 distinct references per PDF and flags overflow. Dates come from labelled text in the first 900 characters of page one or YYYY-MM-DD in a filename. Numeric dates favour day first.
- The same reference recognition drives validation, new ID reservation and link warnings. Searchable text, descriptions and titles are checked. A generated title uses the entire filename stem, even beyond 110 characters. A title edit replaces that hint. Common legal citations and UK postcode patterns are filtered locally. In “see exhibit E14 3rd paragraph” the explicit cue and nearby locator support a reference. “See E14 3rd page” also retains E14. “London E14 3RD” alone reserves nothing. One address does not suppress a separate citation.
- PDF text runs are compared using their direction, position and local text height. Touching fragments can form one word. A normal line wrap can carry a cue or an ordinal to the next line. A gap of more than three local text heights across lines or over five ahead on the same line separates the runs, so a remote footer is less likely to change an address into a reference. This is a heuristic. A close footer, unusual fonts, an ambiguous address, columns or an unexpected reading order can mislead it. Check the source and use explicit brackets such as [E14] in an index description if clarification is needed.
- Images and PDF pages with fewer than 12 extractable letters or numbers trigger manual review. This heuristic includes blank pages. It can miss a scan with a substantial text layer. There is no OCR or semantic interpretation.
- `src/ui.js` sizes the preview against the outer panel, independent of scrollbar changes. Zoom preserves relative scroll position. Layout uses the unrounded page dimensions so a higher-resolution bitmap cannot shift the page through pixel rounding. Pending renders are coalesced, with stale results discarded. A failed higher-resolution render leaves an existing preview in place.
- `src/xlsx.js` builds separate Excel files from the same rows as CSV in `src/validation.js`. The PDF and all spreadsheet formats use the page plan in `src/export.js`. Each contents page holds up to 14 entries. Source drawings are isolated and clipped on A4 sheets above the numbered footer. Contents links and footer IDs allow navigation. Forms, annotations and layers may require rasterisation at up to 200 dpi. Check fine detail, unusual fonts and very narrow images.
- Export does not preserve source interactivity, links, embedded files, pop-up notes or digital signature validity. Clipping is unsafe for redaction. Check individual signed originals. Password-protected and XFA PDFs are unsupported. For DOCX, export a PDF in Word or LibreOffice and check its pagination before importing.
- Limits apply at 500 items, 2,000 evidence pages and 250 MiB of originals. Standalone images must fit 40 megapixels and 65,535 pixels per side. A 32 MiB decoded drawing-stream limit protects multi-stream page assembly. Memory pressure can impose lower limits. Keep browsers updated and use trusted files.

## Build and test

### Repository setup

The application and the eight demo originals work without extracting test data. The remaining synthetic test inputs are bundled in `src/qa/fixtures.zip`, including intentionally invalid inputs and compatibility projects. The runner verifies and restores them before the 40 test steps. To run individual tests or open the saved demo project, run **npm run fixtures** once first. Existing files with unexpected contents stop extraction. Keep your projects outside this repository.

For a short check after installing dependencies, run **npm run test:quick**. This checks the build, restores test fixtures and runs the validation, release, maintenance, Excel and PDF export checks without a browser. The full browser suite is separate.

For the three portfolio outputs, run `python src/qa/check-sample.py` after installing the Python dependencies. It reconciles the Excel files with the PDF links, bookmarks, numbered pages and hashes of the fictional originals.

### Full suite

For development, use Node.js 24, npm, Python 3.12, Poppler's `pdftoppm` on PATH and the installed Chrome and Edge desktop channels. Initial setup may need registry access. The tests run locally with only synthetic material. Use a short extraction path on Windows to preserve the deliberately long test filename. Run from the extracted project root. Set `PYTHON` to the interpreter path if the default `python` command is unsuitable.

```powershell
npm ci --ignore-scripts --no-audit --no-fund
python -m pip install -r requirements.txt
npm run check:build
npm run build
$env:CHANNEL = "chrome"
npm test
$env:CHANNEL = "msedge"
npm test
```

The 40-step runner stops at the first failure. It writes disposable downloads under `src/qa/` and system temporary folders. Use separate extracted directories for concurrent runs. The capacity test creates 501 small PDFs and an oversized-file check uses a temporary 250 MiB + 1 byte file. Allow space for intermediate files.

### Excel export checks in 1.2.2

Run `node src/qa/xlsx-unit.cjs` for the Node and Python workbook tests. Run `node src/qa/xlsx-browser.cjs` for the browser steps with the selected channel. The new checks are also in the main runner. The 1.2.1 test history describes the previous build.

For a Windows acceptance check, open this build offline and use the supplied fictional project `src/qa/compat/sample-1.2.folio`. Choose **Export bundle** and press **Excel** beside **Evidence index** and **Review report**. In desktop Excel, open the two downloads by double-clicking them. There should be no text import wizard or workbook repair prompt. The index should show nine columns and seven documents. The report should show ten columns and two findings. Check that the E09 follow-up note appears only in the report. Check sorting, page ranges, the filter buttons and the frozen first row. The direct **Export index** route must produce the same evidence workbook. For a locale test, use an existing Windows profile where the list separator is a semicolon.

### Replaying the 1.2.1 checks

The runner includes five maintenance steps. `maintenance-unit.cjs` exercises the parser in Node. `maintenance-browser.cjs` drives the HTML in the selected browser. `maintenance-layout.cjs` generates extra E12 PDFs and checks PDF.js extraction and UI allocation. `maintenance-forms.cjs` checks project status and file bytes after submitting forms. `maintenance-verify.py` independently reads the browser downloads.

To check the 19 supplied PDFs by hand, choose one letter under `src/qa/postcodes/cases`. Start an empty bundle, import that PDF, then add `common/02.pdf` through `common/13.pdf` in order. Save and verify. In a disposable copy, propose changing E09 to E14. For A, C, D and E the preview should identify E01. Cancel and discard the draft. For B and F no link is detected and the change applies immediately. Reopen the saved copy before continuing. Add `common/14.pdf` and check both export routes. Repeat in a fresh bundle with the same 14 PDFs in one batch. Keep letters separate.

| Case | Missing before and after file 14 | New ID | Review report after import |
| --- | --- | --- | --- |
| A, C, D, E | E14 | E15 | E01 refers to E14. The sequence gap appears separately. |
| B, F | None | E14 | Header only |

For the optional reproduction, use the original 1.2 HTML with SHA-256 `ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81`. Run these commands once per channel. They assert the earlier defects, writing to `src/qa/release-<channel>-prior12-results`. The standard runner uses separate result folders and requires the corrected behaviour.

```powershell
node src/qa/maintenance-browser.cjs --prior12 "path/to/Folio 1.2.html"
node src/qa/maintenance-forms.cjs --prior12 "path/to/Folio 1.2.html"
python src/qa/maintenance-verify.py --prior12
```

### Replaying the 1.2 review

The six original 1.2 steps run the reference and record unit tests, four real browser flows and an independent Python output check. They run before the capacity test. `src/qa/compat` contains nine synthetic projects made with earlier releases, including two 1.2 copies checked by the maintenance tests. No archived application or private evidence is needed for the standard run.

The following optional commands use the exact 1.1.2 baseline with SHA-256 `465af5bd88fa991ecca899ecaef551151befbb7b98e141a584a68771da56129b`. The first command checks the digest, asserts the old behaviours and writes to a separate results directory. Run once per channel.

```powershell
node src/qa/release-browser.cjs --baseline "path/to/Folio 1.1.2.html"
node src/qa/preview-zoom.cjs "path/to/Folio 1.1.2.html" --reproduce-redraw
```

The second command demonstrates the earlier one-pixel change during an expanded preview retry. The normal runner requires the layout and scroll offsets to remain identical before and after that retry. Once the normal and reference runs finish, compare the resulting PDF objects, rendered pages and CSV files locally. Each pair starts with an earlier sample directory containing `corrected.pdf` and `corrected.csv` from a 1.2 full run or the 1.1.2 replay above. The second directory holds the current full run. The focused `-prior12-results` folder only contains maintenance checks and does not supply the earlier sample. Supply paths to separate extractions if used. Append `--delivery "path/to/Folio 1.2.1"` to check the three delivered files against the first current directory.

```powershell
python src/qa/release-compare.py src/qa/release-chrome-baseline-results src/qa/release-chrome-results
```

The three release samples are `sample.pdf`, `sample.csv` and `sample-review.csv` under `src/qa/release-<channel>-results`. The corresponding `sample-project.folio` is a disposable test output. `release-verify.py` checks page links, footer numbers, original bytes and report rows independently. Poppler compares the rendered pages across different review states. The test output directory also contains disposable versions with a recorded visual check.

The runner also includes a stress test. `node src/qa/release-limits.cjs` opens a synthetic project with all 2,000 notes populated at the text limit. It checks refusal of an extra record, removes one, adds a replacement and verifies the saved project and original source. This can be run separately on either channel.

### Replaying the 1.1.2 review

All 24 synthetic PDFs from the 1.1.2 review are included under `src/qa/cases`. The browser suite selects each group separately and runs the explicit-reference control by replacing just the first postcode record. The PDF and CSV checks use pypdf, Python's CSV reader, SHA-256 and Poppler. The following commands also replay the old behaviour if you have the unchanged 1.1.1 HTML file. Set `CHANNEL` to `chrome` or `msedge` as above.

```powershell
node src/qa/patch-browser.cjs --reproduce "path/to/Folio 1.1.1.html"
python src/qa/patch-outputs.py --reproduce
node src/qa/patch-browser.cjs
python src/qa/patch-outputs.py
```

The normal runner tests synthetic earlier snapshots. If the reproduction commands have already generated the two affected 1.1.1 files, the runner opens and verifies those exact downloads too. For the optional native Word checks, set `FOLIO_WORD_CONTROLS` to a folder with synthetic files named `Unsupported.doc` and `Unsupported.docx` saved by a word processor. The binaries used for the release checks are excluded to keep device-specific metadata out of the source archive. The standard runner still tests disguised extensions and unsupported input without that folder.

### Earlier regressions

`src/qa/preview-zoom.cjs` uses isolated profiles, enables space-consuming scrollbars and verifies actual browser zoom via the viewport and pixel ratio. On the tested Windows browsers, resizing from 1,630 to 1,650 CSS pixels wide at a height of 900 reproduces the old oscillation. Different browser builds, overlay scrollbars or platform settings may change the threshold. To repeat with an archived original, supply its path.

```powershell
node src/qa/preview-zoom.cjs "path/to/Folio.html" --reproduce
python src/qa/audit-inputs.py
node src/qa/reproduce.cjs "path/to/Folio.html"
```

The patch regressions use the installed browser to import synthetic fixtures, create and verify real downloads, and check the complaint preview near the bottom of page two. To reproduce F01–F04 against the unmodified 1.1 release, substitute its local path in both commands. Run them again with the other browser channel.

```powershell
node src/qa/review-regression.cjs "path/to/Folio 1.1.html" --reproduce
node src/qa/legal-citations.cjs --reproduce "path/to/Folio 1.1.html"
```

See [test results](TEST-RESULTS.md) for observed outcomes. Folio’s original code and documentation use the [MIT License](LICENSE). The [licensing notes](LICENSING.md) describe the third-party components and the scope of the earlier dependency review. The standalone HTML includes the MIT text and third-party notices under **Help → Software notices**. OpenAI Codex assisted with design, implementation, the fictional documents, testing and documentation.
