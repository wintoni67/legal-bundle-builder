# Folio · Legal Bundle Builder & Validator

**[Open the live demo](https://wintoni67.github.io/legal-bundle-builder/)** · No sign-in needed · Best on desktop

Folio turns PDFs and images into a numbered bundle. Reordering a document updates the contents, bookmarks and evidence index together. A separate review report keeps follow-up notes out of the PDF.

**Try it in a minute.** Open **Validation** in the fictional case. Select **E06 · Formal complaint** and go to its second page. Can you find the sales email labelled **E09** in the evidence index?

[**View the sample PDF**](samples/Ellis_v_Northline_Fibre.pdf) · [Evidence index (Excel)](samples/Evidence_index.xlsx) · [Review report (Excel)](samples/Review_report.xlsx)

[![Folio 1.2.2. A fictional case, Ellis v Northline Fibre. The £29 broadband advertisement and the contents page from a seven-document, eleven-page bundle.](samples/case-preview.png)](samples/Ellis_v_Northline_Fibre.pdf)

## What would you do with a missing email?

Alex Ellis was offered broadband at **£29 a month**. The March bill shows **£36**. On page 10 of the sample PDF, the complaint refers to a sales email labelled **E09**. The supplied documents do not include that email.

Giving an unrelated document the ID E09 could clear a warning and mislead the reader. In this example the reviewer keeps the reference open and records a request for the email in the separate review report.

## Work through the case

Use the [online demo](https://wintoni67.github.io/legal-bundle-builder/) or choose **Code → Download ZIP** on GitHub. To work offline, extract the ZIP and open the top-level **index.html** in desktop Edge or Chrome. The fictional case loads automatically.

Open **Validation**. The starting case has eight entries, twelve pages and four findings.

| Finding | Decision in the sample |
| --- | --- |
| E03 and E08 contain the same bill | Compare the copies. Remove E08 and keep E03. |
| E07 has a different date in the index | Check the letter. Set the index date to 18 March 2025. |
| E05 is a payment screenshot | Leave it open until someone compares it with the original. |
| E06 refers to the missing E09 | Choose **Follow-up note** and record a request for the original sales email. |

Choose **Export bundle**. The example now has **seven documents, eleven pages and two open findings**. In the PDF, follow the E07 contents link to page 11. Compare the page number with the Excel index. The follow-up note appears only in the review report among these exports.

## My contribution

I’m Dmytro Kotenko, a law graduate interested in legal operations. I practised organising documents, recording review decisions and checking the exported files. I reported a scrolling problem in the preview and noticed that Excel put each CSV row in a single cell on my computer. I then tested the new Excel export and confirmed that the fields opened in separate columns.

I used OpenAI Codex for implementation, test automation and documentation. I also used other AI tools to review the code and demonstration. Folio processes documents locally in the browser. It does not send them to an AI service.

## Scope and privacy

Use fictional documents for this demonstration. Folio has no OCR, redaction or automatic recovery. Saved projects contain the original files and notes without encryption. The evidence index includes filenames and descriptions. Keep private notes out of those fields.

Check exported pages against the originals. Some PDFs are flattened during export and can lose searchable text, annotations or signature functionality. Folio cannot establish authenticity, completeness or compliance with court directions.

[User guide and build instructions](GUIDE.md) · [Test results and limits](TEST-RESULTS.md) · [Third-party licences](LICENSING.md)

## Licence

Folio’s original code and accompanying documentation are available under the [MIT License](LICENSE). Third-party components retain their [own licences and notices](LICENSING.md). In the standalone app, choose **Help → Software notices** to read the full texts offline.
