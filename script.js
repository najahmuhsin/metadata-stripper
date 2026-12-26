
const picker = document.getElementById("picker");
const output = document.getElementById("output");
const dropzone = document.getElementById("dropzone");
const preview = document.getElementById("preview");
const comparison = document.getElementById("comparison");
const exifBefore = document.getElementById("exif-before");
const results = document.getElementById("results");
const errorBox = document.getElementById("error");
let cleanBlob = null;
const downloadBtn = document.getElementById("download");
let originalName = "image";
const exifAfter = document.getElementById("exif-after");
const qualityInput = document.getElementById("quality");
const qualityValue = document.getElementById("quality-value");
const maxWidthInput = document.getElementById("max-width");
const maxHeightInput = document.getElementById("max-height");
let currentFile = null;
let currentImg = null;
let jobId = 0;


function formatSize(bytes) {
  if (bytes < 1024) {
    return bytes + " B";
  } else if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1) + " KB";
  } else {
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }
}

async function showExif(source, box) {
  box.textContent = "Reading metadata...";

  let data = null;
  try {
    data = await exifr.parse(source, true);
  } catch (error) {
    console.log("EXIF read failed:", error);
  }

  if (!data) {
    box.textContent = "No metadata found.";
    return;
  }

  const table = document.createElement("table");
  let rows = 0;

  for (const key in data) {
    const value = data[key];
    let text;

    if (value instanceof Date) {
      text = value.toLocaleString();
    } else if (typeof value === "object") {
      continue;               // skip raw binary or nested data
    } else {
      text = String(value);
    }

    const tr = document.createElement("tr");
    const tdKey = document.createElement("td");
    const tdValue = document.createElement("td");
    tdKey.textContent = key;
    tdValue.textContent = text;
    tr.appendChild(tdKey);
    tr.appendChild(tdValue);
    table.appendChild(tr);
    rows++;
  }

  box.textContent = "";
  if (rows === 0) {
    box.textContent = "No metadata found.";
  } else {
    box.appendChild(table);
  }
}

function processImage() {
  if (!currentFile || !currentImg) return;

  const file = currentFile;
  const img = currentImg;
  const myJob = ++jobId;          // number this run

  downloadBtn.disabled = true;

  // Work out the new size, keeping the proportions
  const maxW = parseInt(maxWidthInput.value);
  const maxH = parseInt(maxHeightInput.value);
  let scale = 1;
  if (maxW > 0 && img.naturalWidth > maxW) {
    scale = Math.min(scale, maxW / img.naturalWidth);
  }
  if (maxH > 0 && img.naturalHeight > maxH) {
    scale = Math.min(scale, maxH / img.naturalHeight);
  }
  const width = Math.round(img.naturalWidth * scale);
  const height = Math.round(img.naturalHeight * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, width, height);

  canvas.toBlob(function (blob) {
    if (myJob !== jobId) return;  // a newer run exists, ignore this one
    if (!blob) return;

    cleanBlob = blob;
    downloadBtn.disabled = false;

    const diff = file.size - blob.size;
    const percent = (Math.abs(diff) / file.size * 100).toFixed(1);
    let change;
    if (diff > 0) {
      change = "(" + percent + "% smaller)";
    } else if (diff < 0) {
      change = "(" + percent + "% larger)";
    } else {
      change = "(same size)";
    }

    comparison.textContent =
      "Before: " + formatSize(file.size) +
      "  →  After: " + formatSize(blob.size) + " " + change + "\n" +
      "Clean dimensions: " + width + " x " + height + " px";

    showExif(blob, exifAfter);
  }, file.type, qualityInput.value / 100);
}

function handleFile(file) {
  results.hidden = true;
  errorBox.textContent = "";
  exifBefore.textContent = "No file chosen yet.";
  exifAfter.textContent = "No file chosen yet.";
  preview.removeAttribute("src");
  comparison.textContent = "";
  downloadBtn.disabled = true;
  cleanBlob = null;
  currentFile = null;
  currentImg = null;
  jobId++;                        // cancels any run still in progress

  if (!file) {
    return;
  }

  if (file.type !== "image/jpeg" && file.type !== "image/png") {
    errorBox.textContent = "Error: only JPEG and PNG files are supported.";
    return;
  }

  originalName = file.name;
  showExif(file, exifBefore);

  const url = URL.createObjectURL(file);
  const img = new Image();

  img.onload = function () {
    output.textContent =
      "File: " + file.name + "\n" +
      "Type: " + file.type + "\n" +
      "Size: " + file.size + " bytes\n" +
      "Dimensions: " + img.naturalWidth + " x " + img.naturalHeight + " px";
    preview.src = url;
    results.hidden = false;

    currentFile = file;
    currentImg = img;
    processImage();
  };

  img.src = url;
}

picker.addEventListener("change", function () {
  handleFile(picker.files[0]);
});

dropzone.addEventListener("dragover", function (event) {
  event.preventDefault();            // required, or "drop" never fires
  dropzone.classList.add("active");
});

dropzone.addEventListener("dragleave", function () {
  dropzone.classList.remove("active");
});

dropzone.addEventListener("drop", function (event) {
  event.preventDefault();            // stops the browser opening the image
  dropzone.classList.remove("active");
  handleFile(event.dataTransfer.files[0]);
});

downloadBtn.addEventListener("click", function () {
  if (!cleanBlob) return;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(cleanBlob);

  // photo to clean photo
  const dot = originalName.lastIndexOf(".");
  const base = originalName.substring(0, dot);
  const ext = originalName.substring(dot);
  a.download = base + "-clean" + ext;

  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 1000);

});

qualityInput.addEventListener("input", function () {
  qualityValue.textContent = qualityInput.value;   // live label while dragging
});

qualityInput.addEventListener("change", processImage);   // re-encode on release
maxWidthInput.addEventListener("change", processImage);
maxHeightInput.addEventListener("change", processImage);