# Lembar

## Convert from PDF

Alat PDF > Convert dari PDF exports PDF to DOCX, XLSX, PPTX, JPG, PNG, WEBP, BMP, TIFF, SVG, TXT, HTML, CSV, JSON, Markdown, EPUB, or raster PDF/A-2b. One local PDF up to 20 MB per run, optional page ranges (up to 30 selected pages), 72/144/216 DPI, JPEG/WEBP quality 50–100%. Images are exported per-page, with an additional ZIP download for multi-page results. Output is capped at 150 MB and 16 megapixels/page.

PDF.js 6.5.438 legacy build reads/renders PDFs. Workers, fonts, CMaps, ICC and codec WASM assets are self-hosted and lazy-loaded; user file bytes are never uploaded. PDF JavaScript actions are not executed; eval/XFA are disabled. Password-protected PDFs are rejected. Native text is extracted by baseline and x-position, without OCR. Scan/image-only PDFs fail text exports with an actionable message; empty pages in mixed PDFs are disclosed.

DOCX has two explicit modes: editable reflowed text (no original images/layout) or page images (not editable text). PPTX contains one page image per slide, fitted without stretching to the first page's aspect ratio. XLSX contains one sheet per selected page; CSV includes page/line numbers. Columns are heuristically inferred from text gaps and positions, and all values remain strings. Complex tables, merged cells, multi-column reading order and numeric conversion require review. CSV formula-like text is neutralized. JSON retains page dimensions, lines, cells and coordinates. HTML/XML content is escaped; HTML contains no scripts/external assets. Markdown and EPUB contain reflowed text, not page images. EPUB includes a navigation document and spine with uncompressed mimetype first. SVG wraps a PNG page image; it is not a vector reconstruction. BMP is 24-bit uncompressed; TIFF is lossless uncompressed per-page RGBA.

PDF/A-2b is generated from opaque RGB JPEG page images, with embedded sRGB output intent, XMP identification and a file ID. It does not preserve searchable text, forms, signatures, links or attachments. A two-page generated fixture passed veraPDF 1.30.4's built-in 2b profile locally; browser conversions are not individually validated. Validate archival deliverables independently. The converter does not assert that a source PDF already conforms to PDF/A.

New dependencies: docx 9.5.1, PptxGenJS 4.0.1 and PDF.js 6.5.438. Source/license notices are in `dist/vendor/pdf-export-ATTRIBUTION.txt`. QA uses actual exported Office ZIP structures, image decoding, extracted content/page order and local veraPDF; native Microsoft Office rendering has not been verified.

## Convert to PDF

Alat PDF > Convert ke PDF accepts DOCX, Word 97–2003 DOC, XLSX/XLS, PPTX, JPG/JPEG, PNG, WEBP, BMP, TIFF, HEIC/HEIF, SVG, GIF, TXT, HTML, CSV, Markdown, RTF, ODT, DRM-free EPUB, and JSON. It supports A4/Letter, portrait/landscape, per-file PDF downloads/open action, and batch ZIP. Images fit within pages; TIFF uses every frame, GIF/HEIC use the first image. SVG is sanitized and rasterized; inline CSS, scripts, foreign objects, animation, and external resources are removed.

Document conversion is **content reflow, not layout-faithful Office rendering**. PDF text uses embedded Noto Sans and can be selected/searched. Latin/Greek/Cyrillic are supported; unsupported glyphs become `?` with a result warning. DOCX uses Mammoth for headings/paragraphs/basic tables/images, without original page layout/header/footer. DOC and RTF extract body text only. DOC piece-table extraction can include tracked-deleted text: accept/reject revisions in Word first. PPTX processes text and embedded raster images in presentation relationship order, starting each slide on a new page, without spatial layout/themes/charts/animations/SmartArt. Spreadsheet PDF output contains every sheet with cached formatted values and basic tables; formulas are not recalculated. ODT/EPUB extract text and basic tables; EPUB follows spine order. JSON is pretty-printed. HTML/Markdown are parsed as inert content, never inserted as live HTML; external resources/CSS/scripts are not fetched or executed. HTML tables and inline text are simplified; links are printed as text, not active links. Use native Print/Export to PDF when original design is required.

Libraries load locally on demand: existing pdf-lib, SheetJS, fflate, heic-to; new Mammoth 1.11.0, Marked 15.0.12, CFB 1.2.2, UTIF 3.1.0, pako 1.0.11, fontkit 1.1.1, and Noto Sans Regular. License/source notices are in `dist/vendor/conversion-ATTRIBUTION.txt` and adjacent licenses. No conversion service, OCR, PDF-to-Office export, or external file upload has been added.

Limits: 10 files, 10 MB/file, 30 MB total, 100 pages and 50 MB output/PDF, 500,000 characters, 20,000 content blocks. Spreadsheet-to-PDF: 5,000 data rows, 20 columns/sheet, 50,000 cells total. ZIP-based documents: 2,000 entries / 50 MB expanded total. Images: 20 megapixels; TIFF: 100 frames and 80 megapixels total. Cancel/navigation invalidates generated downloads; batch failures are reported per-file and successful files remain downloadable. Input documents are not modified.

## Excel Tools

The Excel Tools dropdown supports XLSX/XLS/CSV/JSON input, header-aligned row merge (one selected sheet per file), split all sheets or split by row count (ZIP), two-file comparison by row position or unique ID, automatic unique-key discovery, duplicate removal by selected columns, and conversion of one selected sheet to XLSX, CSV or JSON. All processing runs in a lazy classic worker with locally bundled SheetJS CE 0.20.3 (Apache-2.0); ZIP uses the existing fflate bundle. No input file is uploaded. SheetJS source: https://docs.sheetjs.com/docs/getting-started/installation/standalone/ . License is included under `dist/vendor/SheetJS.LICENSE`.

These are tabular **value** operations: formatting, macros, links, charts and active formulas are not retained. Excel cached formula values are used, never recalculated; formulas without cached values are rejected. Dates from Excel use serial numbers. CSV cells are read as text to preserve leading zeros. CSV export prefixes potentially formula-like strings with an apostrophe. JSON input supports arrays of flat objects or arrays of rows, and JSON output is an array of objects. Row 1 must have unique nonempty headers for operations that use headers. Numbers and strings compare distinctly; empty/missing cells compare equally. ID comparisons reject duplicate/empty keys. Automatic mode picks the first shared unique column, which the user should confirm represents a real ID. Preview shows only 20 data rows; downloads contain the complete result.

Limits: 10 MB/file, 30 MB total, 10 files, 100,000 data rows, 100 columns, 500,000 total selected cells, at most 100 row-split parts and 100,000 report entries. Merge uses selection order. Split output sheet files are numbered in original sheet order; row splits repeat the header. Source files are never modified.

## Text Tools

The Text Tools dropdown includes line-by-line comparison, duplicate-line removal, live word/character counting, uppercase/lowercase, literal find-and-replace, and email/phone extraction. Operations run in a lazy module worker without new dependencies, file uploads, or browser storage. Results can be copied or downloaded as UTF-8 TXT; edits invalidate prior downloads.

Comparison normalizes CRLF/CR to LF and uses bounded LCS (maximum 4 million table cells / 10,000 combined lines). Added/deleted/equal lines have text markers and line numbers, not color alone. Text is rendered using DOM textContent/value, never interpreted as HTML. Duplicate removal keeps the first original line and its position; optional trim/case settings affect matching only. Terminal newline is preserved separately. Character counting uses Intl.Segmenter grapheme clusters where available, with a disclosed code-point fallback; whitespace includes spaces/tabs/newlines. Words use Intl.Segmenter word-like segments, and an empty input has zero lines. A trailing newline adds a blank line to the counter and comparison.

Find/replace escapes the search as a literal regex and uses a replacement callback, so symbols such as `.*` and `$&` remain ordinary text. Search is case-sensitive by default. Empty search is rejected. Transform input is capped at 500,000 UTF-16 units per column, and replacement output is capped at 2 million units.

Extraction finds common ASCII email patterns and 8–15-digit phone candidates, preserves first-seen formatting, deduplicates emails case-insensitively and phones by digits, avoids matches inside detected emails, and excludes common date patterns. It does not verify deliverability, phone ownership, country validity, or distinguish every long number from inventory codes. These limits are disclosed in the interface.

## QR & Barcode Tools

The sidebar groups PDF, Image, and QR/Barcode tools into native keyboard-accessible `<details>` dropdowns. Selecting a tool expands its group and collapses the others.

- QR Code Generator: UTF-8 text/URLs (up to 2000 bytes), M error correction, four-module quiet zone, integer-scaled black-on-white PNG and scalable SVG.
- QR Code Scanner: one QR per image (JPG/PNG/WEBP/HEIC via the existing image decoder), or explicit camera opt-in. Camera processing stays local, requests video only, and stops on successful decoding, manual stop, category collapse, route change, document hiding, or page exit. Late-granted permission after leaving is cleaned up immediately. Camera requires secure context (HTTPS or localhost); image scanning is the fallback.
- QR WiFi: escaped SSID/password fields, WPA/WPA2 Personal, WEP, open network, and hidden SSID. Generated QR contains the credentials by design; no persistent storage is used.
- QR WhatsApp: validates an international number and URL-encodes an optional starting message. It does not contact WhatsApp or send messages while generating.
- Inventory barcode generator: Code 128, 1–80 printable ASCII characters, PNG/SVG downloads. It labels an existing item code; it does not create inventory records.

Scan contents are shown as plain text. Only HTTP/HTTPS links without embedded credentials get a separate explicit open action; QR links are never opened automatically. Input changes invalidate old downloads. The generator/decoder/barcode libraries are bundled locally and loaded on demand: qrcode-generator 1.4.4 (MIT, Kazuhiko Arase), jsQR 1.4.0 (Apache-2.0), JsBarcode 3.11.6 (MIT). Licenses and attribution are included under `dist/vendor`.

## Image tools

### Remove and replace background

The Image Tools menu includes **Hapus background**: local AI foreground segmentation, transparent PNG, solid colors (picker/HEX/swatches), and custom background images. Images are processed in a module worker with ONNX Runtime Web 1.20.1 and U2NETP. Model/runtime files are self-hosted under `dist/vendor/background`; approximately 16 MB is fetched only when removal first runs. No third-party image API or photo uploads are used. Cancellation terminates the worker; retry creates a fresh session. A completed cutout is cached in memory so changing backgrounds does not rerun inference. Output is PNG, capped at 2048 pixels on the longest side. Background images use centered cover placement. Fine hair, translucent objects, and similar foreground/background colors may not segment perfectly.

Model source: https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx; verified MD5 `8e83ca70e441ab06c318d82300c84806`. Model architecture and Apache-2.0 license: https://github.com/xuebinqin/U-2-Net. Runtime: https://www.npmjs.com/package/onnxruntime-web/v/1.20.1, MIT. Runtime and model licenses and runtime third-party notices are included in `dist/vendor/background`.

The shared sidebar now contains an Image Tools group: convert, compress/resize, crop, remove EXIF, and batch conversion with ZIP download. Accepted inputs: JPG/JPEG, PNG, WEBP, HEIC/HEIF. Output: JPG, PNG, WEBP (no HEIC encoder). HEIC decoding uses the lazy-loaded local heic-to 1.6.7 distribution, which includes a decoder worker. ZIP generation uses the lazy-loaded local fflate 0.8.2 module. Licenses are included under `dist/vendor`.

Image quality is an encoder setting, not a guaranteed percentage reduction. PNG is lossless and does not use the quality slider. Resize fits within the specified bounds, keeps aspect ratio, and does not upscale. Crop supports pointer selection and keyboard-editable source pixel coordinates. Metadata removal re-encodes decoded pixels without copying source EXIF/GPS/XMP. JPG/HEIC become quality-100 JPG; PNG/WEBP become PNG. Animation/multiframe inputs produce a single image. JPG transparency is flattened to white. Original files are never modified.

Limits: 30 MB per image, 100 MB per selection, 30 files, 40 megapixels per image, and 80 megapixels across retained decoded images. Batch processing is sequential; results can be downloaded individually or as one ZIP. HEIC and ZIP dependencies load only when needed. No file contents are sent to a server.

A lightweight Indonesian PDF workspace. Static HTML, CSS and native JavaScript; no framework, build step, analytics or server upload endpoint.

- Merge PDFs with an explicit file order.
- Extract selected pages into one PDF, preserving the input order and removing duplicate page numbers.
- Rotate every page relative to its existing rotation.
- Compress a PDF toward a 1–90% file-size reduction target, with presets and actual before/after sizes. Compression uses progressively stronger JPEG settings and downsampling for supported RGB/Gray JPEG and Flate images. Text stays as text. The percentage is a best-effort size target, never a promise or a JPEG-quality setting.
- Download the result locally. Original files are never modified.

The bundled pdf-lib 1.17.1 module is loaded only inside a module worker, on the first PDF action. Local system fonts avoid extra font requests. Files stay in browser memory until reset or navigation. Limits: 50 MiB per file, 100 MiB total, 30 files. Password-protected PDFs are unsupported. Merging/extracting may not preserve document-level bookmarks, interactive form behavior, digital signatures or accessibility tags; use ordinary document PDFs and keep originals.

Serve `dist` with any static HTTP server. `.openai/hosting.json` configures Sites hosting. No install or build is required. Browser support: modern browsers with ES modules, module workers, File/Blob and object URLs.

`dist/vendor/pdf-lib.LICENSE.md` contains the bundled library license. The app makes no runtime calls to a third-party PDF service.

Optional WebMCP tools are registered only when `document.modelContext` is available; unsupported browsers keep the same interface.

Compression is lazy-loaded and runs in the existing PDF worker using native browser bitmap/canvas APIs. It uses bounded image decoding (16 million pixels), processes images sequentially, preserves unsupported images, skips masks/custom color spaces, and refuses digitally signed PDFs. Unsupported images and already efficient files can prevent the requested target. Original bytes are returned if no smaller output is found. No page rasterization, new runtime dependency, external service, or upload was added.
