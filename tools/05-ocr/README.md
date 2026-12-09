# OCR and document reading

**Status:** preferred option proven in one product (a compliance product, KYC and expense receipts). Review date: set when adopted.

## Preferred option
1. **Text first, OCR second.** If a PDF has a text layer, read it with a PDF text library (.NET: PdfPig; browser: PDF.js). Only OCR pages that return no text.
2. **Local Tesseract CLI** for images and scanned pages (`-l eng`, `--psm 3` for full pages, `--psm 6` for a single block such as a receipt). Render PDF pages to PNG with **pdftoppm** (`-scale-to 2500 -png`, one page at a time).
3. **No hosted OCR or AI service for personal or confidential documents.** Nothing leaves the machine; this keeps the tool out of the sub-processor list.
4. **Parse with rules, then have a person confirm.** OCR output is a low-confidence draft: store source quote and page, show candidates, never treat as verification.

## How to integrate (any .NET service)
- Configure absolute executable paths in the settings class (for example `OCR_TESSERACT_PATH`, `OCR_PDFTOPPM_PATH`). Refuse relative paths. If unset, report "OCR not configured, review manually"; never return empty text as if it were a result.
- Run with `ProcessStartInfo`, `UseShellExecute=false`, arguments through `ArgumentList` (never a shell string), 40 s timeout, kill the process tree on timeout.
- Bound everything: image up to 40 megapixels (check PNG/JPEG headers before decoding), rendered page up to 25 MB, output text up to 100,000 chars, PDFs up to 25 pages (8 for receipts), at most 2 concurrent runs (semaphore).
- Work in a fresh GUID temp folder (owner-only permissions), delete only that folder afterwards; never build a path from a file name.
- Scan uploads for malware before reading (ClamAV) and keep the original file as the evidence.
- Browser-side reading (statements the user holds): PDF.js extracts text items; group by y-position into lines, then parse with regexes. Runs on the device; show every value for checking before use.

## Gaps and cautions
- English only (`eng`) so far; add language packs deliberately.
- Receipt parsing is regex-based and market-specific (currency tokens, date formats); extend with tests per market.
- Accuracy on phone photos is not measured; add a small labelled sample before relying on it.
- Tesseract and pdftoppm must be installed on each host and updated like any dependency.

## ISO 27001 notes
Local processing means no external supplier (A.5.19-5.23). Temp files are short-lived and removed (A.8.10). Log counts and hashes, never document text (A.8.15).
