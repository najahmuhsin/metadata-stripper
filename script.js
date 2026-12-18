
console.log("script loaded");
const picker = document.getElementById("picker");
const output = document.getElementById("output");
const dropzone = document.getElementById("dropzone");
const preview = document.getElementById("preview");

function handleFile(file) {
  if (!file) {
    output.textContent = "No file chosen yet.";
    return;
  }

  if (file.type !== "image/jpeg" && file.type !== "image/png") {
    output.textContent = "Error: only JPEG and PNG files are supported.";
    return;
  }

  const url = URL.createObjectURL(file);
  const img = new Image();

  img.onload = function () {
    output.textContent =
      "File: " + file.name + "\n" +
      "Type: " + file.type + "\n" +
      "Size: " + file.size + " bytes\n" +
      "Dimensions: " + img.naturalWidth + " x " + img.naturalHeight + " px";
    preview.src = url;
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