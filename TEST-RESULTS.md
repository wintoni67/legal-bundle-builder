# Folio 1.2.2 Excel export checks

20 December 2026

This build adds local Excel downloads for the evidence index and the separate review report. It preserves the project format, PDF code, dependency versions and the two CSV formats. It was built from the 1.2.1 source archive. The original archive and standalone HTML were left untouched.

## Results for this build

| Check | Result |
| --- | --- |
| Build integrity | The source built the supplied standalone HTML. The build check matched its bytes. |
| Validation and PDF | The validation, release and maintenance unit tests and the PDF export smoke test passed. |
| Workbook content | Five paired spreadsheet cases passed via Node and the Python standard library. The cases cover multiple contents pages, ordering, a report without findings, leading zeroes, literal formula-like text, line breaks, Cyrillic, quotes, commas, currency symbols, XML escapes, dates around 1900 and 2,050 rows with 2,000 notes. An oversized field stopped the export. |
| Script integration | A separate Node harness exercised the embedded scripts using simulated DOM events and an adapted renderer. Eighteen download actions passed across the demo and two saved fictional projects. A missing ID blocked exports. Both index routes produced identical workbooks. |
| Compatibility | The six CSVs matched the preceding version byte for byte. Read-only inspection of the matching workbooks compared 335 cell positions. IDs, values, notes, columns, filters and frozen headings matched expectations. The evidence workbooks omitted the private notes. |
| Application readback | LibreOffice Calc opened both sample workbooks and rendered each to one landscape A4 page. An additional 7-document index and 3-finding report round-tripped through Calc with all 112 cells matching CSV, including the headings. |

## Portfolio package checks

Before the MIT release, the portfolio package matched the original 1.2.2 HTML byte for byte. The MIT build changes only the embedded software notices in that HTML. The local verification used the available dependency files, including the pdf-lib distribution recovered from the existing release. This was not a fresh registry installation.

- **npm run test:quick** verified the build, restored the synthetic test data and passed the validation, release, maintenance, Excel and PDF smoke checks.
- **python src/qa/check-sample.py** reconciled the seven original files with the eleven-page sample, checked the table of contents, bookmarks and return links, and verified the two open review items. The sample was exported with the release modules in Node using the fictional saved case.
- These checks do not exercise the browser interface.

## MIT release checks

The MIT build of Folio 1.2.2 has SHA-256 `a75c248a38a7eb2175389d71a2cc542da1ea8caef2d677df37ade90de9074992`. Comparing the two HTML files confirmed that only the software notices changed. The application code, embedded demo and third-party licence texts are unchanged. The build check, quick tests and sample reconciliation passed again. These checks did not include a fresh Chrome or Edge run.

## Outstanding desktop checks

Chrome and Microsoft Edge were unavailable in this build environment. The new browser test and the full 40-step runner are included for a Windows run. The simulated clicks do not measure the native download UI, keyboard focus or browser layout. The files were checked in LibreOffice Calc. Microsoft Excel desktop still needs a direct opening test before making a compatibility claim about a particular Excel version. See the [test procedure](GUIDE.md#excel-export-checks-in-122).

The only example data in this archive is fictional. Earlier browser results below refer exclusively to previous versions.

---

## Historical results

The following logs belong to the preceding release.

<details>
<summary>Folio 1.2.1 · Regression evidence</summary>


Private maintenance release · Windows x64 10.0.26300 · 20 December 2026

| Installed desktop channel | Folio 1.2 baseline | Final Folio 1.2.1 run |
| --- | --- | --- |
| Chrome 159.0.8154.108 | All six cases and both forms reproduced | 38 of 38 passed |
| Microsoft Edge 159.0.4402.72 | All six cases and both forms reproduced | 38 of 38 passed |

Each run includes browser steps and shared Node and Python checks. The same 38 steps ran in each environment. The [technical guide](GUIDE.md#build-and-test) explains how to repeat them. The two earlier-release reproductions and the comparisons below are additional checks.

## Inputs and build

- The original standalone 1.2 HTML and its archived `index.html` matched SHA-256 `ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81`. The earlier source archive matched `d58f2ca9f92fbb8b6bb506401d9877d1c23330549fe1df2e885781d2b1fb2d9c`. All 137 original files matched the earlier working copy and the build check passed. A separate working copy was used.
- The input QA archive matched `2420053089ce4b8b9bdab7dda03e6cf06035d6c2fe80d49b19b7399924a15dbe`. All 19 synthetic PDFs have distinct digests and are included unchanged in `src/qa/postcodes`. The nine compatibility snapshots are fictional. No confidential material, installed dependencies, device profiles or disposable result folders are included.
- Two clean builds and the final standalone HTML matched `49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda`. The package and lockfile version changed to 1.2.1. Dependency versions, notices, demo files, project format and PDF export code stayed unchanged. The licensing document identifies its historical scope.
- Each clean directory used Node 24.22.3 and npm 11.6.2 with the local cache and `ci --ignore-scripts --offline --no-audit --no-fund`. Both ran `node src/build.cjs --check`, rebuilt and executed `node src/qa/run-all.cjs` with local dependencies. The final runs followed the extra description fix.
- Playwright 1.62.1 drove the installed browsers headlessly with separate profiles. Local tools included Python 3.12.14, pypdf 6.21.4, ReportLab 4.4.9, NumPy 2.3.5, Pillow 13.0.0 and Poppler 26.11.0.

## Focused findings and regressions

### References

The pairs below show the missing target before the last import and the ID assigned to the unrelated document. Both browser channels agreed with the supplied 1.2 observations. Each run started a fresh bundle for each letter and import method.

| Case | 1.2 | 1.2.1 | Effect of proposing E09 → E14 in 1.2.1 |
| --- | --- | --- | --- |
| A | None / E14 | E14 / E15 | E01 would link |
| B | E14 / E15 | None / E14 | No link |
| C | E14 / E15 | E14 / E15 | E01 would link |
| D | None / E14 | E14 / E15 | E01 would link |
| E | E14 / E15 | E14 / E15 | E01 would link |
| F | None / E14 | None / E14 | No link |

- In A and D the original postcode rule consumed a genuine citation followed by an ordinal. In B a PDF.js text run at vertical coordinate 624 was followed in extraction order by the page count at 28. Joining all runs with spaces produced a false page locator. The patch uses local wording and PDF text positions, including text direction. Ordinary line wraps can still carry a reference.
- With a link, Cancel returned to the draft. Discarding it left the original verified project intact. With no link, saving the ID applied it immediately. We reopened the pre-edit verified copy before continuing. Checks compared projects byte for byte, checked E01–E13 in order, then verified fresh and batch allocation, warnings and downloads.
- For A, C, D and E the review CSV records E01 on page 2 with target E14 and E15 on page 15 with a separate sequence gap. B and F produce the header alone. Both evidence CSV routes agree. Python independently checked all 12 import flows and six separate-import PDFs per channel, including document bytes, project digests, page ranges, links and footers.
- Isolated Node assertions cover titles, descriptions, generated filename hints, mixed address and law-report text, ordinal locators, case, non-breaking spaces, other numbers and link impact. In each browser, 16 generated E12 layouts exercised PDF.js directly. Six extra UI flows tested imports and warnings using title, description and PDF variants. Extracted text can still have ambiguous wording or order. Folio does not perform OCR.

For an additional visual check, Poppler rendered the 15-page separate-import exports from both versions and both browsers for each of the six letters at 842 pixels on the long edge. We compared all pixels and extracted text. In the changed cases, the only different pixels fell inside the last ID cell of the contents and the final footer ID. The evidence page bodies matched.

```text
PASS Chrome 159.0.8154.108 90 page pairs. A, B and D differ only in the final ID on the contents and final footer. C, E and F match on every page.
PASS Edge 159.0.4402.72 90 page pairs. A, B and D differ only in the final ID on the contents and final footer. C, E and F match on every page.
PASS both browsers produced matching renders for each build, case and page. All 360 grayscale renders and extracted text checked.
```

### Saving and reopening

- On 1.2, unchanged, reverted and equivalent submissions in both editors marked a verified project dirty. The project bytes were identical and the previous file still verified. Blank unchecked notes had the same symptom. An independently framed 1.2 project also demonstrated changes to leading whitespace, CRLF, an initial line break and a NUL character after untouched submissions.
- The new code compares effective field values, fills the description as text and removes only selected notes that actually exist. The tests check the save label and the cancellable leave event for clean, verified, unverified, unverified with pending changes and dirty cases. They cover the index editor, Undo, order, reading position, manual checks, deselecting a removal, real note removal, a genuine rename and actual metadata edits.
- Real snapshots from 1.0 through 1.2 opened and verified. The 1.2 sample and separately checked copy also re-saved byte for byte. The reader re-evaluates references on opening, while existing IDs remain fixed. Review previous assignments manually where the earlier version may already have used the wrong ID.

### Additional checks with original 1.2 downloads

Each channel opened the earlier first-13 and final snapshots for A–F in 1.2.1. Each of these 12 downloads verified and re-saved byte for byte. Adding the last PDF to each earlier first-13 snapshot produced the same project as starting fresh in 1.2.1. On already populated A and D copies, proposing a different ID for E14 disclosed the existing link to E01. We cancelled the edit.

We also added a private follow-up to E01 on two earlier 13-record test copies. In B the obsolete address finding disappeared and the note was retained under Stored follow-ups. The review CSV had only a header. Removing the stored note on a disposable copy restored the original bytes. In C the reference and note remained active. Python independently read the project data, report rows and ordinary exports, including PDF text and decoded streams. These are additional migration checks outside the 38 steps.

```text
Offline chrome 159.0.8154.108 Folio 1.2 · Legal bundle builder ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81
PASS old note B created on 1.2 in review CSV
PASS old note C created on 1.2 in review CSV
PASS No observed external requests, WebSocket connections or uncaught page errors.
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS migrated A verified and re-saved both prior snapshots byte for byte. Old last ID E14 preserved. Fresh addition E15
PASS migrated B verified and re-saved both prior snapshots byte for byte. Old last ID E15 preserved. Fresh addition E14
PASS migrated C verified and re-saved both prior snapshots byte for byte. Old last ID E15 preserved. Fresh addition E15
PASS migrated D verified and re-saved both prior snapshots byte for byte. Old last ID E14 preserved. Fresh addition E15
PASS migrated E verified and re-saved both prior snapshots byte for byte. Old last ID E15 preserved. Fresh addition E15
PASS migrated F verified and re-saved both prior snapshots byte for byte. Old last ID E14 preserved. Fresh addition E14
PASS No observed external requests, WebSocket connections or uncaught page errors.
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS old note B inactive and preserved, then removed on test copy header only
PASS old note C active and preserved in review CSV
PASS No observed external requests, WebSocket connections or uncaught page errors.
```

```text
Offline msedge 159.0.4402.72 Folio 1.2 · Legal bundle builder ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81
PASS old note B created on 1.2 in review CSV
PASS old note C created on 1.2 in review CSV
PASS No observed external requests, WebSocket connections or uncaught page errors.
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS migrated A verified and re-saved both prior snapshots byte for byte. Old last ID E14 preserved. Fresh addition E15
PASS migrated B verified and re-saved both prior snapshots byte for byte. Old last ID E15 preserved. Fresh addition E14
PASS migrated C verified and re-saved both prior snapshots byte for byte. Old last ID E15 preserved. Fresh addition E15
PASS migrated D verified and re-saved both prior snapshots byte for byte. Old last ID E14 preserved. Fresh addition E15
PASS migrated E verified and re-saved both prior snapshots byte for byte. Old last ID E15 preserved. Fresh addition E15
PASS migrated F verified and re-saved both prior snapshots byte for byte. Old last ID E14 preserved. Fresh addition E14
PASS No observed external requests, WebSocket connections or uncaught page errors.
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS old note B inactive and preserved, then removed on test copy header only
PASS old note C active and preserved in review CSV
PASS No observed external requests, WebSocket connections or uncaught page errors.
```

```text
PASS Chrome 159.0.8154.108 12 real prior projects and six upgrade imports. B and C notes, project identity, CSV content and four PDF downloads independently checked.
PASS Edge 159.0.4402.72 12 real prior projects and six upgrade imports. B and C notes, project identity, CSV content and four PDF downloads independently checked.
```

## Sample and output checks

The same corrected Chrome state supplied all three files. Starting with eight entries and four findings, we retained E03, removed E08 and set E07 to 18 March 2025. E05 remains open on page 8. E06 occupies pages 9–10 and refers to missing E09 on page 10. E07 is on page 11 alone. Only the review CSV and project copy contain the follow-up. A separate copy tested recording and reversing the E05 decision.

Python checked the seven entries and original bytes, seven contents links, ten return links, eight bookmarks and 11 printed page numbers. The browser runs produced byte-identical evidence and review CSVs and saved samples, also matching the 1.2 samples. The additional comparison used the earlier 1.2 runs and five current states per browser. It checked logical PDF objects, decoded streams and selected renders. Generation times can differ.

```text
Poppler diagnostic: Syntax Error: No display font for 'ArialUnicode'
Poppler diagnostic: Syntax Error: No display font for 'Symbol'
PASS 12 PDFs with 84 matching logical objects per file, excluding Info timestamps.
PASS baseline and sample renders, evidence CSVs, candidate review CSVs and saved projects match.
Sample fonts: /Helvetica, /Helvetica-Bold, /Times-Bold, /Times-Roman
```

All 11 sample pages were inspected visually. In a separate check of 11 application screenshots per channel against the earlier 1.2 runs, 21 of 22 PNGs matched byte for byte. In Edge, six pixels at the ends of a fine line in the promotional preview differed by one colour level in the checked-copy screenshot. The two 1.2.1 runs agreed on that screenshot. We observed no layout shift or difference in the exported sample pages.

## Scope and diagnostics

- No step was skipped in either final run. The original 32 steps, the 2,000-record review stress test and five focused steps ran together. Synthetic native DOC and DOCX files were supplied for unsupported-input checks and are excluded from the archive because word processors can add device metadata. Optional historical reproductions on pre-1.2 HTML builds were outside this maintenance run.
- The 500-document case used compact synthetic files. Each run checked all 2,036 printed footers and low-resolution page renders, 36 contents pages, 501 bookmarks and 500 ranges. A 250 MiB limit test is separate. These results do not establish capacity for every large scan or hardware configuration.
- The 150% preview tests included non-overlay scrollbars, measured browser zoom, 48-frame stability checks and a controlled redraw retry. See the logs for the actual dimensions and the separate page-two scroll measurements. Desktop keyboard and narrow viewport checks do not certify screen-reader or physical mobile behaviour.
- Tests used offline local files. A simulated static origin was fulfilled from disk with request interception. The monitors observed app requests, WebSockets, page errors and selected storage APIs. No external app request was observed. Browser services, extensions, operating-system traffic, sync and backups were outside this measurement. Edge ran outside the restricted launch sandbox. Project copies are unencrypted.
- Poppler reported missing display fonts for Symbol and ArialUnicode. The sample uses neither. `pdffonts` was unavailable, so pypdf identified the fonts. Rendering and comparison completed. Python read the UTF-8 CSV fields and formula guards. No spreadsheet program evaluated the cells. No legal review or court-compliance assessment was performed.

## Execution logs

Temporary device paths have been removed. A 1.2 reproduction pass means the old behaviour matched the expected defect or control. The 1.2.1 assertions require the corrected outcome.

### 1.2 reproduction in Chrome 159.0.8154.108

```text
Offline chrome 159.0.8154.108 Folio 1.2 · Legal bundle builder ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81
PASS A before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS B before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS C before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS D before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS E before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS F before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS No observed external requests, WebSocket connections or uncaught page errors.
Offline chrome 159.0.8154.108 Folio 1.2 · Legal bundle builder ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81
details unchanged verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
details reverted verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
details normalised verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
rename unchanged verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
rename reverted verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
rename normalised verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
REPRODUCED changes to CRLF, spacing, initial newline and NUL in a saved description. Empty notes marked unchanged bytes dirty.
REPRODUCED both untouched forms also mark a clean demo dirty.
PASS No observed external requests, WebSocket connections or uncaught page errors.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS A–F. All originals, stable IDs, project checksums, 12 import flows, both index routes, exact report rows and six PDF exports.
PASS matching original copies after both form paths. Verified the exact changes to stored metadata and notes.
```

### 1.2 reproduction in Edge 159.0.4402.72

```text
Offline msedge 159.0.4402.72 Folio 1.2 · Legal bundle builder ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81
PASS A before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS B before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS C before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS D before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS E before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS F before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS No observed external requests, WebSocket connections or uncaught page errors.
Offline msedge 159.0.4402.72 Folio 1.2 · Legal bundle builder ecf09afc2cdf9d566f577e1b19890fa35eefdf6b9241058ad797fdd9aee45b81
details unchanged verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
details reverted verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
details normalised verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
rename unchanged verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
rename reverted verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
rename normalised verified → Unsaved changes · identical serialisation and original still verifies 0e98327979a4
REPRODUCED changes to CRLF, spacing, initial newline and NUL in a saved description. Empty notes marked unchanged bytes dirty.
REPRODUCED both untouched forms also mark a clean demo dirty.
PASS No observed external requests, WebSocket connections or uncaught page errors.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS A–F. All originals, stable IDs, project checksums, 12 import flows, both index routes, exact report rows and six PDF exports.
PASS matching original copies after both form paths. Verified the exact changes to stored metadata and notes.
```

### 1.2.1 full run in Chrome 159.0.8154.108

```text
Folio QA | Browser channel chrome

[1/38] node src/build.cjs --check
Verified index.html against source and dependency versions.

[2/38] python src/qa/audit-inputs.py
Synthetic inputs generated 12

[3/38] node src/qa/validation-unit.cjs
PASS reference, duplicate, chronology, date, metadata and manual review checks.

[4/38] node src/qa/export-smoke.cjs
PASS export component, original byte checks, link stripping, four error paths

[5/38] python src/qa/colour.py

[6/38] node src/qa/colour-browser.cjs
PASS 159.0.8154.108 PDF generated entirely offline 444288

[7/38] node src/e2e.cjs
Browser chrome 159.0.8154.108 offline
PASS 8 demo entries, 4 expected findings (including an image requiring visual review), PDF and CSV downloads
PASS review, remove, undo, correct index and export 7 remaining documents
PASS manual and chronological order, stable IDs, preview, zoom, filtering, missing and duplicate IDs, CSV formula guard, HTML escaping
PASS project save, restore, corrupted project rejected atomically, original byte equality
PASS batch, 37 documents / 180 assembled pages, import plus exports 12244 ms
PASS rejected malformed, empty, encrypted, damaged PNG and DOCX. Valid files, annotations and link-only PDF retained. Renamed duplicate detected.
PASS separate private import and reserved reference gap
PASS no external requests, no page errors

[8/38] node src/static.cjs
PASS simulated static hosting, PDF with external URI, form PDF and PNG. No outbound attempts, console errors, web storage, cookies or IndexedDB databases.

[9/38] node src/qa/preview-zoom.cjs
chrome browser zoom 100% Folio 150% | 531x751 scrollX=7 | 0 changes in 48 frames
chrome browser zoom 100% redraw before 654,925,1638,781,0,184,0,92 after 654,925,1638,781,0,184,0,92
chrome browser zoom 150% Folio 150% | 532x752 scrollX=4 | 0 changes in 48 frames
chrome browser zoom 150% redraw before 655,926,1642,782,0,184,0,92 after 655,926,1642,782,0,184,0,92

[10/38] node src/qa/complaint-preview.cjs
chrome Validation E06 p.2 125% layouts 1 scroll positions 1 max vertical drift 0.0 px
chrome Validation E06 p.2 150% layouts 1 scroll positions 1 max vertical drift 0.2 px
chrome Validation E06 p.2 175% layouts 1 scroll positions 1 max vertical drift 0.2 px
chrome Validation E06 p.2 150% layouts 1 scroll positions 1 max vertical drift 0.2 px
chrome Validation E06 p.2 125% layouts 1 scroll positions 1 max vertical drift 0.0 px
PASS E06 validation preview retained page 2 and scroll position throughout zoom changes.

[11/38] node src/qa/review-regression.cjs
F01 batch E01,E03 E02 flagged
F01 reverse E01,E03 E02 flagged
F01 separate E01,E03 E02 flagged
F01 self E01,E03 E02 flagged
PASS F01 reserved title IDs, manual override and retained prior IDs
F02 reopened demo badge and prompt retained
F03 wrong selection after second download, header "Copy unverified"
PASS F03 retry, empty file selection, close, verified unchanged snapshot, edits and re-verification
PASS F02 renamed, mixed, partial and same-title cases, 1.0/1.1 snapshots, undo and exact verification
PASS F01 to F03 chrome 159.0.8154.108 no external requests or page errors

[12/38] node src/qa/legal-citations.cjs
Offline chrome 159.0.8154.108
PASS searchable North v West citation ignored, document date retained.
PASS contextual paragraphs and ranges, missing alphanumeric IDs and ambiguous numeric warning.
PASS numeric evidence ID assigned, matched and renamed. No external requests or page errors.

[13/38] node src/qa/patch-browser.cjs
1.1.2 regressions chrome 159.0.8154.108
1 postcode only last ID E16 before and after reopen
1 postcode plus real E14 last ID E17 before and after reopen
1 citation candidates E09, EV-12, AB-23
1 long filename batch E01,E03 reopened
1 long filename reverse E01,E03 reopened
1 long filename separate E01,E03 reopened
1 underscore candidate preserved with no duplicates, edits respected, E3 distinct from E03
2 comment affected 1 of 2 pre-download text warning true
2 layers affected 2 of 2 pre-download text warning true
2 both affected 3 of 4 pre-download text warning true
2 plain affected 0 of 1 pre-download text warning false
3 manual restoration E08 12 -> 6 -> 12 E04 6–7 dirty false
PASS 3 stable ties, multiple sorts, edits, additions, removals, undo, manual moves, clean/verified/dirty snapshots and project isolation
PASS 4 inconsistent, empty and overlong names rejected without changing verified PDF, JPEG or PNG originals
PASS actual binary DOC and OOXML DOCX rejected
PASS files saved by 1.1.1 with the Word suffix and negative demo flag both opened and verified
PASS 4 checked earlier PDF snapshot with Word suffix recovered, corrupt payload rejected
5 exact renamed fixture badge and separation prompt true
PASS 5 old negative demo flag, mixed warning, separate matter and matching title without matching bytes
PASS combined browser checks No observed external requests or page errors

[14/38] python src/qa/patch-outputs.py
PASS: 1 index records, 1 contents sheets, 3 footers, 1 contents links, 2 return links, 2 bookmarks, 0 groups of identical source hashes.
PASS: 1 index records, 1 contents sheets, 3 footers, 1 contents links, 2 return links, 2 bookmarks, 0 groups of identical source hashes.
PASS: 2 index records, 1 contents sheets, 5 footers, 2 contents links, 4 return links, 3 bookmarks, 0 groups of identical source hashes.
PASS: 1 index records, 1 contents sheets, 2 footers, 1 contents links, 1 return links, 2 bookmarks, 0 groups of identical source hashes.
PASS: 8 index records, 1 contents sheets, 12 footers, 8 contents links, 11 return links, 9 bookmarks, 1 groups of identical source hashes.
All hashes matched files, all 10 PDF pages retained their extracted text.
Manual order PDF and CSV, E04 and E08 ranges ('6', '7') ('12', '12')
PASS: 8 index records, 1 contents sheets, 12 footers, 8 contents links, 11 return links, 9 bookmarks, 1 groups of identical source hashes.
All hashes matched files, all 10 PDF pages retained their extracted text.
PASS: 5 index records, 1 contents sheets, 6 footers, 5 contents links, 5 return links, 6 bookmarks, 0 groups of identical source hashes.
PASS date-sorted and custom restored exports retained identifiers, metadata, hashes and link targets
PASS comment 1 of 2 source pages converted, original hashes, visible ink and body extraction checked separately from footers
PASS layers 2 of 2 source pages converted, original hashes, visible ink and body extraction checked separately from footers
PASS both 3 of 4 source pages converted, original hashes, visible ink and body extraction checked separately from footers
PASS plain 0 of 1 source pages converted, original hashes, visible ink and body extraction checked separately from footers

[15/38] node src/qa/reliability.cjs
Reliability chrome 159.0.8154.108
PASS review status, filtered preview, full-screen focus and phone index
PASS blocked download simulations, real download, wrong copy, rejected edit, actual reload warning, verification and draft protection
PASS atomic rejection of six damaged files, 1.0 migration and 1.2 re-opening
PASS 250 MiB + 1 file rejected before read, 40,005,000 pixel image rejected before decode, 2,001 pages, truncated JPEG/PNG/PDF, mixed/sparse scans, export and reopen
PASS notices, no observed external requests, CSP violations, page errors or persistent web storage

[16/38] node src/qa/validation-browser.cjs
Offline chrome 159.0.8154.108
PASS Standalone image has a manual review finding 
PASS Reordering preserves the duplicate review target 
PASS Invalid month names cannot silently become March 
PASS UK month abbreviation Sept 
PASS Due date is not the document date 
PASS Image-only PDF has an explicit manual review finding 
PASS Mixed scans and blank sheet have page-specific findings 
PASS Bracketed custom ID with extraction whitespace 
PASS Unmatched citations after the first 150 are detected 
PASS Repeated title/date pair separated by another date 
PASS Formula-like values escaped including Unicode prefixes 
PASS Do not auto-fill an unresolved PDF citation with an unrelated file from the same batch 
PASS old sort preserves ties, IDs and undated entries last 
PASS newest sort preserves ties, IDs and undated entries last 
PASS CSV download has the guard on the first title 
PASS No network requests or page errors 

[17/38] python src/qa/validation-csv.py
PASS: 4 downloaded CSV entries, 36 data cells. UTF-8, formula guards, quotes, multiline descriptions, IDs, dates, ranges, original filenames and SHA-256 match.

[18/38] node src/qa/pdf-regression.cjs
Synthetic fixtures and output: [temporary local directory]
Syntax Error: No display font for 'Symbol'
Syntax Error: No display font for 'ArialUnicode'
PASS 15 inputs, 2 contents pages, 18 rendered footers, CSV hashes, links, orientation, blank page, long title, artwork integrity
PASS image dimensions preserved through export at the 65,535-pixel side limit

[19/38] python src/qa/verify.py src/qa/assembled.pdf
Checked 37 files, 180 footers, 3 contents pages, 37 links, 38 bookmarks, 174 distinct source text markers.
Rendered 180 pages. Checked corners of 176 pages and the blank sheet.
PASS: assembled.pdf

[20/38] python src/qa/csv-check.py src/qa/assembled.pdf src/qa/assembled.csv src/qa/batch
PASS: 37 index records, 3 contents sheets, 180 footers, 37 contents links, 177 return links, 38 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 175 PDF pages retained their extracted text.

[21/38] python src/qa/csv-check.py src/qa/demo.pdf src/qa/demo.csv src/fixtures
PASS: 8 index records, 1 contents sheets, 12 footers, 8 contents links, 11 return links, 9 bookmarks, 1 groups of identical source hashes.
All hashes matched files, all 10 PDF pages retained their extracted text.

[22/38] python src/qa/csv-check.py src/qa/sample.pdf src/qa/sample.csv src/fixtures
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.

[23/38] python src/qa/csv-check.py src/qa/edges-out.pdf src/qa/edges-out.csv
PASS: 4 index records, 1 contents sheets, 13 footers, 4 contents links, 12 return links, 5 bookmarks, 1 groups of identical source hashes.

[24/38] python src/qa/csv-check.py src/qa/audit-results/scans.pdf src/qa/audit-results/scans.csv src/qa/audit-data
PASS: 4 index records, 1 contents sheets, 7 footers, 4 contents links, 6 return links, 5 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 5 PDF pages retained their extracted text.

[25/38] python src/qa/visual-verify.py
PASS linked PDF outputs have only local destinations. Rendered form field and checkbox contain visible ink.
PASS offline Unicode bookmark and registration marks for all eight EXIF orientations, CMYK, grey, RGB and PNG
PASS sample 11 pages rendered with visible content and footer marks
PASS demo 12 pages rendered with visible content and footer marks
PASS scans 7 pages rendered with visible content and footer marks

[26/38] node src/qa/release-unit.cjs
PASS full citation sets through entry 4,096, ordinal pages, postcode controls, self-links, note schema, checks, limits and invisible suffixes.

[27/38] node src/qa/release-browser.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
E06 page 2 → E07 shows 1 of 1 with Next disabled. Pagination issue not reproduced.
PASS explicit confirmation required before E09 starts pointing to E07.
PASS PDF and both CSV paths show source-specific warnings.
Keyboard split {
  first: 'plus',
  second: 'plus',
  zoom: '150%',
  fit: 'fit',
  next: 'next',
  end: 'prev'
}
Keyboard expanded {
  first: 'plus',
  second: 'plus',
  zoom: '150%',
  fit: 'fit',
  next: 'next',
  end: 'prev'
}
Record.doc + ["a0"] 0 Mismatch
Record.doc + ["200b"] 0 Mismatch
Record.doc + ["200b","a0"] 0 Mismatch
Record.doc + ["2060"] 0 Mismatch
Record.doc + ["feff"] 0 Mismatch
batch 14th file E15 E14 still open
separate 14th file E15 E14 still open
title 14th file E15 E14 still open
description 14th file E15 E14 still open
postcode 14th file E14 no open citation
ordinal-address 14th file E14 no open citation
mixed 14th file E15 E14 still open
See E14 1st page detected: true
See E14 2nd page detected: true
See E14 3rd page detected: true
See E14 4th page detected: true
SEE E14 3RD PAGE detected: true
See E14 page 3 detected: true
[E14] 3rd page detected: true
PASS candidate regressions
PASS No observed external requests, WebSocket connections or uncaught page errors.

[28/38] node src/qa/release-reviews.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS reference note keeps E09 open. Old and pre-note copies rejected. Downloaded three sample files from two-open state.
PASS checked only on a separate reopened synthetic copy. Status, notes and report round-tripped. Reopening the check restored two open findings.
PASS simultaneous links, Cancel preserves draft and full verified state, duplicate ID rejected, changed and restored links, distinct gap and citation.
PASS undo retained review on its entry. Relevant edits reopened the check. Unrelated edits left it intact.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[29/38] node src/qa/release-integrity.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS seven actual local snapshot fixtures from 1.0, 1.1, 1.1.1 and 1.1.2 reopened and verified, including invisible suffix recovery.
PASS identical sources retain distinct notes across sort, save, reopen and undo. No transfer on ID reuse. Literal HTML stays text.
PASS 13 malformed projects rejected atomically. Recomputed checksums on different notes or status cannot verify the live copy.
PASS mixed PDF, sparse and blank page notices retained after manual check with no note, reopen and reverse.
PASS 70 reference candidates including the last beyond the visible summary, expandable export and two contents pages.
PASS blocked IDs stop all exports including the direct index route.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[30/38] node src/qa/release-usability.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS preview controls and document rows at 320–1280 pixels, including a simulated four-digit page label.
PASS export and check dialogs fit at 1600, 1280, 390 and 320 pixels. Draft changes guarded.
PASS Escape keeps the draft, an inactive private follow-up can be removed and never closes a missing reference.
PASS native binary DOC and DOCX with invisible suffixes received Word-specific advice.
PASS direct status and preview focus, concurrent checks on one entry, isolated private notes, old copy rejected after a note-only edit.
PASS 4,097 distinct references in a real PDF. Full 4,096-item checked set, overflow warning and final target impact.
PASS actual 2,000-page PDF at 320 pixels. Rapid paging, final keyboard step, retained page and repeated keyboard zoom to 150%.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[31/38] python src/qa/release-verify.py
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS seven original byte streams in four projects. All five 11-page render sets and evidence CSV bytes match. Review status and private notes isolated.
PASS separate visual and reference notes on the same source. No cross-assignment to the second target.
PASS all 4,096 report targets and final private note, overflow flag and header-only CSV with no findings.
PASS: 17 index records, 2 contents sheets, 19 footers, 17 contents links, 17 return links, 18 bookmarks, 0 groups of identical source hashes.
PASS report CSV title and note guards, quotes, Unicode, line breaks, identical-file target and all 70 distinct missing reference IDs.

[32/38] node src/qa/release-limits.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS 2000 review records with 400 UTF-16 units each. First manifest bytes 2480274 extra record refused, verified state preserved, cleared one then added another, verified and reopened with intact source.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[33/38] node src/qa/maintenance-unit.cjs
PASS local citation cues, ordinals, wrapped and non-breaking whitespace, postcodes, bracketed and legal citations, titles, descriptions, allocation and impact.

[34/38] node src/qa/maintenance-browser.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS A before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS B before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS C before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS D before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS E before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS F before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS No observed external requests, WebSocket connections or uncaught page errors.

[35/38] node src/qa/maintenance-layout.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS 16 generated PDF.js layouts. Multi-font fragments, wrapping, rotation, remote columns, footers, NBSP, legal and mixed text.
PASS additional E12 allocation and warnings in the UI for titles, descriptions, address-only text and PDF fragments.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[36/38] node src/qa/maintenance-forms.cjs
Offline chrome 159.0.8154.108 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
details unchanged verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
details reverted verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
details normalised verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
rename unchanged verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
rename reverted verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
rename normalised verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
PASS CRLF, spacing, initial newline and NUL preserved. Empty unchecked notes keep verification and identical bytes.
PASS clean, verified, unverified, unverified with pending changes and dirty states. Real rename invalidates verification.
PASS Undo, sorted IDs, manual check, reading position, note-removal toggle and real removal. Actual metadata change reopens the check.
PASS actual 1.2 draft and checked copies both reopen, verify and re-save byte for byte.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[37/38] python src/qa/maintenance-verify.py
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS A–F. All originals, stable IDs, project checksums, 12 import flows, both index routes, exact report rows and six PDF exports.
PASS matching original copies after both form paths. Verified the exact changes to stored metadata and notes.

[38/38] node src/qa/capacity.cjs
CAPACITY compact source bytes 1418759
PASS 500 accepted, 501st rejected. Building large outputs…
PASS large download, verification and reopen, including a title ending on a truncation space
PASS all 501 bookmark destinations and visible body and footer marks on 2,036 low-resolution renders
PASS 500 original files and hashes, 500 CSV ranges, 36 contents pages, 501 bookmarks counted, 2,000 source markers, 2,036 printed footer strings, all destinations and return links

PASS · 38 steps completed
```

### 1.2.1 full run in Edge 159.0.4402.72

```text
Folio QA | Browser channel msedge

[1/38] node src/build.cjs --check
Verified index.html against source and dependency versions.

[2/38] python src/qa/audit-inputs.py
Synthetic inputs generated 12

[3/38] node src/qa/validation-unit.cjs
PASS reference, duplicate, chronology, date, metadata and manual review checks.

[4/38] node src/qa/export-smoke.cjs
PASS export component, original byte checks, link stripping, four error paths

[5/38] python src/qa/colour.py

[6/38] node src/qa/colour-browser.cjs
PASS 159.0.4402.72 PDF generated entirely offline 444288

[7/38] node src/e2e.cjs
Browser msedge 159.0.4402.72 offline
PASS 8 demo entries, 4 expected findings (including an image requiring visual review), PDF and CSV downloads
PASS review, remove, undo, correct index and export 7 remaining documents
PASS manual and chronological order, stable IDs, preview, zoom, filtering, missing and duplicate IDs, CSV formula guard, HTML escaping
PASS project save, restore, corrupted project rejected atomically, original byte equality
PASS batch, 37 documents / 180 assembled pages, import plus exports 14793 ms
PASS rejected malformed, empty, encrypted, damaged PNG and DOCX. Valid files, annotations and link-only PDF retained. Renamed duplicate detected.
PASS separate private import and reserved reference gap
PASS no external requests, no page errors

[8/38] node src/static.cjs
PASS simulated static hosting, PDF with external URI, form PDF and PNG. No outbound attempts, console errors, web storage, cookies or IndexedDB databases.

[9/38] node src/qa/preview-zoom.cjs
msedge browser zoom 100% Folio 150% | 531x751 scrollX=7 | 0 changes in 48 frames
msedge browser zoom 100% redraw before 654,925,1638,781,0,184,0,92 after 654,925,1638,781,0,184,0,92
msedge browser zoom 150% Folio 150% | 532x752 scrollX=4 | 0 changes in 48 frames
msedge browser zoom 150% redraw before 655,926,1642,782,0,184,0,92 after 655,926,1642,782,0,184,0,92

[10/38] node src/qa/complaint-preview.cjs
msedge Validation E06 p.2 125% layouts 1 scroll positions 1 max vertical drift 0.0 px
msedge Validation E06 p.2 150% layouts 1 scroll positions 1 max vertical drift 0.2 px
msedge Validation E06 p.2 175% layouts 1 scroll positions 1 max vertical drift 0.2 px
msedge Validation E06 p.2 150% layouts 1 scroll positions 1 max vertical drift 0.2 px
msedge Validation E06 p.2 125% layouts 1 scroll positions 1 max vertical drift 0.0 px
PASS E06 validation preview retained page 2 and scroll position throughout zoom changes.

[11/38] node src/qa/review-regression.cjs
F01 batch E01,E03 E02 flagged
F01 reverse E01,E03 E02 flagged
F01 separate E01,E03 E02 flagged
F01 self E01,E03 E02 flagged
PASS F01 reserved title IDs, manual override and retained prior IDs
F02 reopened demo badge and prompt retained
F03 wrong selection after second download, header "Copy unverified"
PASS F03 retry, empty file selection, close, verified unchanged snapshot, edits and re-verification
PASS F02 renamed, mixed, partial and same-title cases, 1.0/1.1 snapshots, undo and exact verification
PASS F01 to F03 msedge 159.0.4402.72 no external requests or page errors

[12/38] node src/qa/legal-citations.cjs
Offline msedge 159.0.4402.72
PASS searchable North v West citation ignored, document date retained.
PASS contextual paragraphs and ranges, missing alphanumeric IDs and ambiguous numeric warning.
PASS numeric evidence ID assigned, matched and renamed. No external requests or page errors.

[13/38] node src/qa/patch-browser.cjs
1.1.2 regressions msedge 159.0.4402.72
1 postcode only last ID E16 before and after reopen
1 postcode plus real E14 last ID E17 before and after reopen
1 citation candidates E09, EV-12, AB-23
1 long filename batch E01,E03 reopened
1 long filename reverse E01,E03 reopened
1 long filename separate E01,E03 reopened
1 underscore candidate preserved with no duplicates, edits respected, E3 distinct from E03
2 comment affected 1 of 2 pre-download text warning true
2 layers affected 2 of 2 pre-download text warning true
2 both affected 3 of 4 pre-download text warning true
2 plain affected 0 of 1 pre-download text warning false
3 manual restoration E08 12 -> 6 -> 12 E04 6–7 dirty false
PASS 3 stable ties, multiple sorts, edits, additions, removals, undo, manual moves, clean/verified/dirty snapshots and project isolation
PASS 4 inconsistent, empty and overlong names rejected without changing verified PDF, JPEG or PNG originals
PASS actual binary DOC and OOXML DOCX rejected
PASS files saved by 1.1.1 with the Word suffix and negative demo flag both opened and verified
PASS 4 checked earlier PDF snapshot with Word suffix recovered, corrupt payload rejected
5 exact renamed fixture badge and separation prompt true
PASS 5 old negative demo flag, mixed warning, separate matter and matching title without matching bytes
PASS combined browser checks No observed external requests or page errors

[14/38] python src/qa/patch-outputs.py
PASS: 1 index records, 1 contents sheets, 3 footers, 1 contents links, 2 return links, 2 bookmarks, 0 groups of identical source hashes.
PASS: 1 index records, 1 contents sheets, 3 footers, 1 contents links, 2 return links, 2 bookmarks, 0 groups of identical source hashes.
PASS: 2 index records, 1 contents sheets, 5 footers, 2 contents links, 4 return links, 3 bookmarks, 0 groups of identical source hashes.
PASS: 1 index records, 1 contents sheets, 2 footers, 1 contents links, 1 return links, 2 bookmarks, 0 groups of identical source hashes.
PASS: 8 index records, 1 contents sheets, 12 footers, 8 contents links, 11 return links, 9 bookmarks, 1 groups of identical source hashes.
All hashes matched files, all 10 PDF pages retained their extracted text.
Manual order PDF and CSV, E04 and E08 ranges ('6', '7') ('12', '12')
PASS: 8 index records, 1 contents sheets, 12 footers, 8 contents links, 11 return links, 9 bookmarks, 1 groups of identical source hashes.
All hashes matched files, all 10 PDF pages retained their extracted text.
PASS: 5 index records, 1 contents sheets, 6 footers, 5 contents links, 5 return links, 6 bookmarks, 0 groups of identical source hashes.
PASS date-sorted and custom restored exports retained identifiers, metadata, hashes and link targets
PASS comment 1 of 2 source pages converted, original hashes, visible ink and body extraction checked separately from footers
PASS layers 2 of 2 source pages converted, original hashes, visible ink and body extraction checked separately from footers
PASS both 3 of 4 source pages converted, original hashes, visible ink and body extraction checked separately from footers
PASS plain 0 of 1 source pages converted, original hashes, visible ink and body extraction checked separately from footers

[15/38] node src/qa/reliability.cjs
Reliability msedge 159.0.4402.72
PASS review status, filtered preview, full-screen focus and phone index
PASS blocked download simulations, real download, wrong copy, rejected edit, actual reload warning, verification and draft protection
PASS atomic rejection of six damaged files, 1.0 migration and 1.2 re-opening
PASS 250 MiB + 1 file rejected before read, 40,005,000 pixel image rejected before decode, 2,001 pages, truncated JPEG/PNG/PDF, mixed/sparse scans, export and reopen
PASS notices, no observed external requests, CSP violations, page errors or persistent web storage

[16/38] node src/qa/validation-browser.cjs
Offline msedge 159.0.4402.72
PASS Standalone image has a manual review finding 
PASS Reordering preserves the duplicate review target 
PASS Invalid month names cannot silently become March 
PASS UK month abbreviation Sept 
PASS Due date is not the document date 
PASS Image-only PDF has an explicit manual review finding 
PASS Mixed scans and blank sheet have page-specific findings 
PASS Bracketed custom ID with extraction whitespace 
PASS Unmatched citations after the first 150 are detected 
PASS Repeated title/date pair separated by another date 
PASS Formula-like values escaped including Unicode prefixes 
PASS Do not auto-fill an unresolved PDF citation with an unrelated file from the same batch 
PASS old sort preserves ties, IDs and undated entries last 
PASS newest sort preserves ties, IDs and undated entries last 
PASS CSV download has the guard on the first title 
PASS No network requests or page errors 

[17/38] python src/qa/validation-csv.py
PASS: 4 downloaded CSV entries, 36 data cells. UTF-8, formula guards, quotes, multiline descriptions, IDs, dates, ranges, original filenames and SHA-256 match.

[18/38] node src/qa/pdf-regression.cjs
Synthetic fixtures and output: [temporary local directory]
Syntax Error: No display font for 'Symbol'
Syntax Error: No display font for 'ArialUnicode'
PASS 15 inputs, 2 contents pages, 18 rendered footers, CSV hashes, links, orientation, blank page, long title, artwork integrity
PASS image dimensions preserved through export at the 65,535-pixel side limit

[19/38] python src/qa/verify.py src/qa/assembled.pdf
Checked 37 files, 180 footers, 3 contents pages, 37 links, 38 bookmarks, 174 distinct source text markers.
Rendered 180 pages. Checked corners of 176 pages and the blank sheet.
PASS: assembled.pdf

[20/38] python src/qa/csv-check.py src/qa/assembled.pdf src/qa/assembled.csv src/qa/batch
PASS: 37 index records, 3 contents sheets, 180 footers, 37 contents links, 177 return links, 38 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 175 PDF pages retained their extracted text.

[21/38] python src/qa/csv-check.py src/qa/demo.pdf src/qa/demo.csv src/fixtures
PASS: 8 index records, 1 contents sheets, 12 footers, 8 contents links, 11 return links, 9 bookmarks, 1 groups of identical source hashes.
All hashes matched files, all 10 PDF pages retained their extracted text.

[22/38] python src/qa/csv-check.py src/qa/sample.pdf src/qa/sample.csv src/fixtures
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.

[23/38] python src/qa/csv-check.py src/qa/edges-out.pdf src/qa/edges-out.csv
PASS: 4 index records, 1 contents sheets, 13 footers, 4 contents links, 12 return links, 5 bookmarks, 1 groups of identical source hashes.

[24/38] python src/qa/csv-check.py src/qa/audit-results/scans.pdf src/qa/audit-results/scans.csv src/qa/audit-data
PASS: 4 index records, 1 contents sheets, 7 footers, 4 contents links, 6 return links, 5 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 5 PDF pages retained their extracted text.

[25/38] python src/qa/visual-verify.py
PASS linked PDF outputs have only local destinations. Rendered form field and checkbox contain visible ink.
PASS offline Unicode bookmark and registration marks for all eight EXIF orientations, CMYK, grey, RGB and PNG
PASS sample 11 pages rendered with visible content and footer marks
PASS demo 12 pages rendered with visible content and footer marks
PASS scans 7 pages rendered with visible content and footer marks

[26/38] node src/qa/release-unit.cjs
PASS full citation sets through entry 4,096, ordinal pages, postcode controls, self-links, note schema, checks, limits and invisible suffixes.

[27/38] node src/qa/release-browser.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
E06 page 2 → E07 shows 1 of 1 with Next disabled. Pagination issue not reproduced.
PASS explicit confirmation required before E09 starts pointing to E07.
PASS PDF and both CSV paths show source-specific warnings.
Keyboard split {
  first: 'plus',
  second: 'plus',
  zoom: '150%',
  fit: 'fit',
  next: 'next',
  end: 'prev'
}
Keyboard expanded {
  first: 'plus',
  second: 'plus',
  zoom: '150%',
  fit: 'fit',
  next: 'next',
  end: 'prev'
}
Record.doc + ["a0"] 0 Mismatch
Record.doc + ["200b"] 0 Mismatch
Record.doc + ["200b","a0"] 0 Mismatch
Record.doc + ["2060"] 0 Mismatch
Record.doc + ["feff"] 0 Mismatch
batch 14th file E15 E14 still open
separate 14th file E15 E14 still open
title 14th file E15 E14 still open
description 14th file E15 E14 still open
postcode 14th file E14 no open citation
ordinal-address 14th file E14 no open citation
mixed 14th file E15 E14 still open
See E14 1st page detected: true
See E14 2nd page detected: true
See E14 3rd page detected: true
See E14 4th page detected: true
SEE E14 3RD PAGE detected: true
See E14 page 3 detected: true
[E14] 3rd page detected: true
PASS candidate regressions
PASS No observed external requests, WebSocket connections or uncaught page errors.

[28/38] node src/qa/release-reviews.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS reference note keeps E09 open. Old and pre-note copies rejected. Downloaded three sample files from two-open state.
PASS checked only on a separate reopened synthetic copy. Status, notes and report round-tripped. Reopening the check restored two open findings.
PASS simultaneous links, Cancel preserves draft and full verified state, duplicate ID rejected, changed and restored links, distinct gap and citation.
PASS undo retained review on its entry. Relevant edits reopened the check. Unrelated edits left it intact.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[29/38] node src/qa/release-integrity.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS seven actual local snapshot fixtures from 1.0, 1.1, 1.1.1 and 1.1.2 reopened and verified, including invisible suffix recovery.
PASS identical sources retain distinct notes across sort, save, reopen and undo. No transfer on ID reuse. Literal HTML stays text.
PASS 13 malformed projects rejected atomically. Recomputed checksums on different notes or status cannot verify the live copy.
PASS mixed PDF, sparse and blank page notices retained after manual check with no note, reopen and reverse.
PASS 70 reference candidates including the last beyond the visible summary, expandable export and two contents pages.
PASS blocked IDs stop all exports including the direct index route.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[30/38] node src/qa/release-usability.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS preview controls and document rows at 320–1280 pixels, including a simulated four-digit page label.
PASS export and check dialogs fit at 1600, 1280, 390 and 320 pixels. Draft changes guarded.
PASS Escape keeps the draft, an inactive private follow-up can be removed and never closes a missing reference.
PASS native binary DOC and DOCX with invisible suffixes received Word-specific advice.
PASS direct status and preview focus, concurrent checks on one entry, isolated private notes, old copy rejected after a note-only edit.
PASS 4,097 distinct references in a real PDF. Full 4,096-item checked set, overflow warning and final target impact.
PASS actual 2,000-page PDF at 320 pixels. Rapid paging, final keyboard step, retained page and repeated keyboard zoom to 150%.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[31/38] python src/qa/release-verify.py
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS: 7 index records, 1 contents sheets, 11 footers, 7 contents links, 10 return links, 8 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 9 PDF pages retained their extracted text.
PASS seven original byte streams in four projects. All five 11-page render sets and evidence CSV bytes match. Review status and private notes isolated.
PASS separate visual and reference notes on the same source. No cross-assignment to the second target.
PASS all 4,096 report targets and final private note, overflow flag and header-only CSV with no findings.
PASS: 17 index records, 2 contents sheets, 19 footers, 17 contents links, 17 return links, 18 bookmarks, 0 groups of identical source hashes.
PASS report CSV title and note guards, quotes, Unicode, line breaks, identical-file target and all 70 distinct missing reference IDs.

[32/38] node src/qa/release-limits.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS 2000 review records with 400 UTF-16 units each. First manifest bytes 2480274 extra record refused, verified state preserved, cleared one then added another, verified and reopened with intact source.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[33/38] node src/qa/maintenance-unit.cjs
PASS local citation cues, ordinals, wrapped and non-breaking whitespace, postcodes, bracketed and legal citations, titles, descriptions, allocation and impact.

[34/38] node src/qa/maintenance-browser.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS A before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS B before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS C before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS D before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS E before E14 impact E01 → E14, cancelled separate and batch E15 both warnings and CSVs checked
PASS F before none impact none, disposable edit restored separate and batch E14 both warnings and CSVs checked
PASS No observed external requests, WebSocket connections or uncaught page errors.

[35/38] node src/qa/maintenance-layout.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
PASS 16 generated PDF.js layouts. Multi-font fragments, wrapping, rotation, remote columns, footers, NBSP, legal and mixed text.
PASS additional E12 allocation and warnings in the UI for titles, descriptions, address-only text and PDF fragments.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[36/38] node src/qa/maintenance-forms.cjs
Offline msedge 159.0.4402.72 Folio 1.2.1 · Legal bundle builder 49ddb3ce992452705b750f88611eac9650344bd237c832e81dc45ea85829fdda
details unchanged verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
details reverted verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
details normalised verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
rename unchanged verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
rename reverted verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
rename normalised verified → Copy verified · identical serialisation and original still verifies 0e98327979a4
PASS CRLF, spacing, initial newline and NUL preserved. Empty unchecked notes keep verification and identical bytes.
PASS clean, verified, unverified, unverified with pending changes and dirty states. Real rename invalidates verification.
PASS Undo, sorted IDs, manual check, reading position, note-removal toggle and real removal. Actual metadata change reopens the check.
PASS actual 1.2 draft and checked copies both reopen, verify and re-save byte for byte.
PASS No observed external requests, WebSocket connections or uncaught page errors.

[37/38] python src/qa/maintenance-verify.py
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS: 14 index records, 1 contents sheets, 15 footers, 14 contents links, 14 return links, 15 bookmarks, 0 groups of identical source hashes.
All hashes matched files, all 14 PDF pages retained their extracted text.
PASS A–F. All originals, stable IDs, project checksums, 12 import flows, both index routes, exact report rows and six PDF exports.
PASS matching original copies after both form paths. Verified the exact changes to stored metadata and notes.

[38/38] node src/qa/capacity.cjs
CAPACITY compact source bytes 1418759
PASS 500 accepted, 501st rejected. Building large outputs…
PASS large download, verification and reopen, including a title ending on a truncation space
PASS all 501 bookmark destinations and visible body and footer marks on 2,036 low-resolution renders
PASS 500 original files and hashes, 500 CSV ranges, 36 contents pages, 501 bookmarks counted, 2,000 source markers, 2,036 printed footer strings, all destinations and return links

PASS · 38 steps completed
```

</details>
