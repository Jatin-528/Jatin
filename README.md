# 📷 Photo Studio

A privacy-friendly photo resizer, compressor and editor that runs entirely in your browser. No uploads, no server, no dependencies.

## Features
- Drag & drop, multiple photos (batch export)
- Resize by width/height (aspect lock) or percentage scale
- Compress with quality slider, or hit a **target file size** (KB)
- Convert between JPEG, WebP and PNG
- Crop to ratios (1:1, 4:3, 16:9, 4:5, 9:16), rotate, flip
- Brightness, contrast, saturation, hue, blur, grayscale, sepia, invert
- Duplicate a photo (with edits applied) or copy it to the clipboard
- Live before/after file size and dimensions

## Run
Open `index.html` in a modern browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Deploy on GitHub Pages
Push to GitHub → **Settings → Pages** → deploy from the `main` branch, root folder.

## Notes
- Live adjustments use `CanvasRenderingContext2D.filter`, which needs a recent Chrome, Edge, Firefox or Safari.
- PNG is lossless, so quality and target size apply to JPEG/WebP only.

## License
MIT
