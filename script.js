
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
const formatSelect = document.getElementById("format");
let cleanExt = ".jpg";
const fileListBox = document.getElementById("file-list");
let batchFiles = [];
const batchResultsBox = document.getElementById("batch-results");
let batchResults = [];  
const zipBtn = document.getElementById("download-zip");
let batchJob = 0;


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




function extensionFor(type) {
  if (type === "image/jpeg") return ".jpg";
  if (type === "image/png") return ".png";
  if (type === "image/webp") return ".webp";
  return ".img";
}




function loadImage(file) {
  return new Promise(function (resolve, reject) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error("Could not load " + file.name));
    };
    img.src = url;
  });
}



async function cleanOne(file) {
  const img = await loadImage(file);

  const outType = formatSelect.value === "same" ? file.type : formatSelect.value;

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
  if (outType === "image/jpeg") {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise(function (resolve) {
    canvas.toBlob(resolve, outType, qualityInput.value / 100);
  });
  if (!blob) throw new Error("Could not encode " + file.name);

  const dot = file.name.lastIndexOf(".");
  const base = dot > 0 ? file.name.substring(0, dot) : file.name;

  return {
    name: base + "-clean" + extensionFor(blob.type),
    blob: blob,
    before: file.size,
    after: blob.size
  };
}




async function cleanBatch(files) {
  const myBatch = ++batchJob;
  batchResults = [];
  batchResultsBox.textContent = "";
  zipBtn.disabled = true;

  for (let i = 0; i < files.length; i++) {
    const li = document.createElement("li");
    li.textContent = files[i].name + ": working...";
    batchResultsBox.appendChild(li);

    try {
      const result = await cleanOne(files[i]);
      if (myBatch !== batchJob) return;
      batchResults.push(result);
      li.textContent = result.name + ": " + formatSize(result.before) +
        " → " + formatSize(result.after);
    } catch (error) {
      li.textContent = files[i].name + ": failed (" + error.message + ")";
    }
  }
  zipBtn.disabled = batchResults.length === 0;
}




function processImage() {
  if (!currentFile || !currentImg) return;

  const file = currentFile;
  const img = currentImg;
  const outType = formatSelect.value === "same" ? file.type : formatSelect.value;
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
  if (outType === "image/jpeg") {
    ctx.fillStyle = "white";                 // JPEG has no transparency
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);

  canvas.toBlob(function (blob) {
    if (myJob !== jobId) return;  // a newer run exists, ignore this one
    if (!blob) return;

    cleanBlob = blob;
    cleanExt = extensionFor(blob.type);      // what the browser REALLY produced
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
        if (outType !== blob.type) {
      comparison.textContent += "\nNote: this browser could not make " +
        outType + ", so it produced " + blob.type + " instead.";
    }
    showExif(blob, exifAfter);
  }, outType, qualityInput.value / 100);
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





function handleFiles(list) {
  const all = Array.from(list);

  const valid = all.filter(function (f) {
    return f.type === "image/jpeg" || f.type === "image/png";
  });
  const skipped = all.length - valid.length;

  batchFiles = valid;

  fileListBox.textContent = "";
  for (let i = 0; i < valid.length; i++) {
    const li = document.createElement("li");
    li.textContent = valid[i].name + " (" + formatSize(valid[i].size) + ")";
    fileListBox.appendChild(li);
  }

  if (valid.length === 0) {
    handleFile(all[0]);
  } else {
    handleFile(valid[0]);
  }

  if (valid.length > 0 && skipped > 0) {
    errorBox.textContent = skipped + " file(s) skipped: only JPEG and PNG are supported.";
  }
  cleanBatch(valid);
}

picker.addEventListener("change", function () {
  handleFiles(picker.files);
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
  handleFiles(event.dataTransfer.files);
});

downloadBtn.addEventListener("click", function () {
  if (!cleanBlob) return;

  const a = document.createElement("a");
  a.href = URL.createObjectURL(cleanBlob);

  // photo to clean photo
    const dot = originalName.lastIndexOf(".");
  const base = dot > 0 ? originalName.substring(0, dot) : originalName;
  a.download = base + "-clean" + cleanExt;

  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 1000);

});

function rerun() {
  processImage();                      // refresh the single-image panel
  if (batchFiles.length > 0) {
    cleanBatch(batchFiles);            // re-clean every file with the new settings
  }
}

qualityInput.addEventListener("input", function () {
  qualityValue.textContent = qualityInput.value;
});

qualityInput.addEventListener("change", rerun);
maxWidthInput.addEventListener("change", rerun);
maxHeightInput.addEventListener("change", rerun);
formatSelect.addEventListener("change", rerun);

zipBtn.addEventListener("click", async function () {
  if (batchResults.length === 0) return;

  zipBtn.disabled = true;
  zipBtn.textContent = "Building zip...";

  const zip = new JSZip();
  const used = {};

  for (let i = 0; i < batchResults.length; i++) {
    let name = batchResults[i].name;
    if (used[name]) {
      const dot = name.lastIndexOf(".");
      name = name.substring(0, dot) + "-" + used[name] + name.substring(dot);
    }
    used[batchResults[i].name] = (used[batchResults[i].name] || 0) + 1;
    zip.file(name, batchResults[i].blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });

  const a = document.createElement("a");
  a.href = URL.createObjectURL(zipBlob);
  a.download = "clean-images.zip";
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 1000);

  zipBtn.textContent = "Download all as .zip";
  zipBtn.disabled = false;
});