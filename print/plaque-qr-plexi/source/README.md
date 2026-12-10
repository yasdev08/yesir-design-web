# Regenerate the plate

Requirements: Python 3 with `segno uharfbuzz fonttools brotli` (`zxing-cpp opencv-python-headless pypdfium2` to verify scans), Node with Playwright.

1. Download the brand fonts as static TTF into a `fonts/` folder: `Bricolage-600.ttf`,
   `Inter-500.ttf`, `PlexMono-500.ttf`, `PlexArabic-500.ttf` (Google Fonts). The logo is read
   from `brand/logos/yesir-lockup-horizontal-dark.svg` (master artwork, not a font).
2. `python3 plexi.py fonts ..` — writes the SVG layers and the standalone QR.
3. `SP=/tmp node mockup.js ..` — renders the two mockups.
4. `node pdf.js ..` — builds the print PDFs (color, white, cut).

Edit `URL`, the texts and sizes at the top of `build()` in `plexi.py`.
