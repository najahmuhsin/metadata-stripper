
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

function handleFile(file) {
    exifAfter.textContent = "No file chosen yet.";
  results.hidden = true;
  errorBox.textContent = "";
  exifBefore.textContent = "No file chosen yet.";
  preview.removeAttribute("src");
  comparison.textContent = "";
  downloadBtn.disabled = true;
  cleanBlob = null;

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
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);

    canvas.toBlob(function (blob) {
      cleanBlob = blob;
      console.log("Clean file size:", blob.size, "bytes");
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
        "  →  After: " + formatSize(blob.size) + " " + change;

        showExif(blob, exifAfter);
    }, file.type, 0.92);
  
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