# Lembar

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
