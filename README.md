# Metadata Stripper

A privacy tool that shows the hidden metadata (EXIF) inside your photos and
gives you a clean copy with all of it removed.

**Everything runs in your browser. Your photos are never uploaded anywhere.**

**Live demo:** https://najahmuhsin.github.io/metadata-stripper/



## Why this exists

Photos from phones and cameras often carry hidden data: GPS coordinates, the
device model, and the exact date and time. Posting such a photo online can leak
your home address. This tool lets you see what is hiding in a photo and
remove it before sharing.

## Features

- Drag-and-drop or file picker for JPEG and PNG images
- Shows file info (dimensions, size) and the metadata found in the original
- Removes all metadata by re-encoding the image through an HTML5 canvas
- Shows the metadata of the clean copy, so you can check it is gone
- Before/after file size comparison for every image
- Quality slider (JPEG and WebP) and max width/height resizing
- Format conversion to JPEG, PNG or WebP
- Batch processing: drop many images at once, download them individually
  or together as a single .zip

## How it works

1. The image file is read in the browser, and its metadata is parsed with
   [exifr](https://github.com/MikeKovarik/exifr).
2. The image is drawn onto an off-screen `<canvas>`, which holds only pixels.
3. The canvas is exported as a new image file with `canvas.toBlob()`. Metadata
   is not part of the pixels, so it is not copied.
4. The clean file is offered for download, and read again to verify the result.
5. For batches, [JSZip](https://stuk.github.io/jszip/) packs the clean images
   into one .zip file.

No backend, no accounts, no network requests with your images.

## Run it locally

No build step or install is needed.

```bash
git clone git@github.com:najahmuhsin/metadata-stripper.git
cd metadata-stripper
```

Then open `index.html` in a browser (or use the VS Code "Live Server"
extension).

## Project structure

```
index.html   page structure
style.css    styling
script.js    all the logic
```

## Known limitations

- Re-encoding recompresses JPEGs, so there is a small quality loss.
  Use the quality slider to control it.
- PNG files can become larger after re-encoding, because the browser's
  canvas encoder is less efficient than dedicated tools. Converting to WebP
  usually fixes this.
- The clean copy may still contain basic file-format data, such as a JFIF
  header and a standard sRGB colour profile written by the browser. This is
  not personal information.
- The two libraries (exifr and JSZip) are loaded from the jsDelivr CDN, so
  the page needs an internet connection to load them. Your images are never
  sent there.
- Animated or unusual image formats are not supported.

## Built with

HTML, CSS and plain JavaScript (no framework), plus exifr and JSZip.

## Author

Najah Muhsin