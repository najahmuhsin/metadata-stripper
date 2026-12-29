
const picker = document.getElementById("picker");
const dropzone = document.getElementById("dropzone");
const errorBox = document.getElementById("error");
const qualityInput = document.getElementById("quality");
const qualityValue = document.getElementById("quality-value");
const maxWidthInput = document.getElementById("max-width");
const maxHeightInput = document.getElementById("max-height");
const formatSelect = document.getElementById("format");
let batchFiles = [];
let batchResults = [];  
const zipBtn = document.getElementById("download-zip");
let batchJob = 0;
const cardsBox = document.getElementById("cards");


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
    after: blob.size,
    origWidth: img.naturalWidth,
    origHeight: img.naturalHeight,
    width: width,
    height: height
  };
}



function downloadBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 1000);
}

function makeCard(file) {
  const root = document.createElement("div");
  root.className = "card";

  const thumb = document.createElement("img");
  thumb.className = "thumb";
  thumb.alt = "Preview of " + file.name;
  const thumbUrl = URL.createObjectURL(file);
  thumb.onload = function () {
    URL.revokeObjectURL(thumbUrl);
  };
  thumb.src = thumbUrl;

  const title = document.createElement("h3");
  title.textContent = file.name;

  const status = document.createElement("p");
  status.className = "status";
  status.textContent = "Original: " + formatSize(file.size) + " (cleaning...)";

  const headBefore = document.createElement("h4");
  headBefore.textContent = "Hidden metadata found";
  const exifBefore = document.createElement("div");

  const headAfter = document.createElement("h4");
  headAfter.textContent = "Metadata in the clean copy";
  const exifAfter = document.createElement("div");

  const btn = document.createElement("button");
  btn.textContent = "Download clean image";
  btn.disabled = true;

  root.append(thumb, title, status, headBefore, exifBefore, headAfter, exifAfter, btn);
  return { root: root, status: status, exifBefore: exifBefore, exifAfter: exifAfter, btn: btn };
}

function fillCard(card, result) {
  const diff = result.before - result.after;
  const percent = (Math.abs(diff) / result.before * 100).toFixed(1);
  let change;
  if (diff > 0) {
    change = "(" + percent + "% smaller)";
  } else if (diff < 0) {
    change = "(" + percent + "% larger)";
  } else {
    change = "(same size)";
  }

  card.status.textContent =
    "Original: " + result.origWidth + " x " + result.origHeight + " px, " +
    formatSize(result.before) + "\n" +
    "Clean: " + result.width + " x " + result.height + " px, " +
    formatSize(result.after) + " " + change;

  showExif(result.blob, card.exifAfter);

  card.btn.disabled = false;
  card.btn.onclick = function () {
    downloadBlob(result.blob, result.name);
  };
}

async function cleanBatch(files) {
  const myBatch = ++batchJob;
  batchResults = [];
  cardsBox.textContent = "";
  zipBtn.disabled = true;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const card = makeCard(file);
    cardsBox.appendChild(card.root);
    showExif(file, card.exifBefore);

    try {
      const result = await cleanOne(file);
      if (myBatch !== batchJob) return;
      batchResults.push(result);
      fillCard(card, result);
    } catch (error) {
      if (myBatch !== batchJob) return;
      card.status.textContent = "Failed: " + error.message;
    }
  }

  zipBtn.disabled = batchResults.length === 0;
}

function handleFiles(list) {
  const all = Array.from(list);
  const valid = all.filter(function (f) {
    return f.type === "image/jpeg" || f.type === "image/png";
  });
  const skipped = all.length - valid.length;

  batchFiles = valid;
  errorBox.textContent = "";

  if (valid.length === 0) {
    batchJob++;                       // cancel any batch still running
    cardsBox.textContent = "";
    zipBtn.disabled = true;
    if (all.length > 0) {
      errorBox.textContent = "Error: only JPEG and PNG files are supported.";
    }
    return;
  }

  if (skipped > 0) {
    errorBox.textContent = skipped + " file(s) skipped: only JPEG and PNG are supported.";
  }
  cleanBatch(valid);
}

function rerun() {
  if (batchFiles.length > 0) {
    cleanBatch(batchFiles);
  }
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