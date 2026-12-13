import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

/**
 * Turns a visible page section into a multi-page A4 PDF and downloads it.
 * Charts and cards are captured as they appear on screen.
 */
export async function exportElementToPdf(element, filename) {
  if (!element) {
    throw new Error("Nothing to export yet.");
  }

  const capture = async (ignoreImages) => {
    const target = document.createElement("canvas");
    target.getContext("2d", { willReadFrequently: true });
    const scale = 1.4;
    return html2canvas(element, {
      canvas: target,
      backgroundColor: "#0d1117",
      scale,
      useCORS: true,
      allowTaint: false,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth: Math.max(element.scrollWidth, 1200),
      onclone: (clonedDocument) => {
        const clonedRoot = clonedDocument.querySelector("[data-pdf-root]");
        if (!clonedRoot) {
          return;
        }

        // Put the complete score immediately after the report title on page one.
        const score = clonedRoot.querySelector("[data-pdf-score], #score");
        if (score) {
          clonedRoot.firstElementChild.after(score);
          score.querySelectorAll("details").forEach(node => {
            node.open = true;
            node.querySelector("summary").style.display = "block";
          });
          score.querySelectorAll("[role=tooltip]").forEach(node => node.remove());
          score.querySelectorAll(".score-fill").forEach(node => {
            node.parentElement.style.marginTop = "12px";
          });
          const meterCaption = score.querySelector(".score-caption");
          if (meterCaption) meterCaption.style.marginTop = "16px";
          score.querySelectorAll("*").forEach(node => { node.style.animation = "none"; });
        }

        clonedRoot.querySelectorAll(".overflow-x-auto").forEach((node) => {
          node.style.overflow = "visible";
        });

        if (ignoreImages) {
          clonedRoot.querySelectorAll("img").forEach((image) => {
            image.removeAttribute("src");
            image.style.background = "#30363d";
          });
        }
        const bounds = clonedRoot.getBoundingClientRect();
        target.width = Math.ceil(bounds.width * scale);
        target.height = Math.ceil(bounds.height * scale);
      },
    });
  };

  let canvas;

  try {
    canvas = await capture(false);
  } catch {
    canvas = await capture(true);
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  // Embed only the visible slice so readers never decode a full report per page.
  const slice = document.createElement("canvas");
  slice.width = canvas.width;
  const rows = Math.floor(canvas.width * pageHeight / pageWidth);
  if (!rows || !canvas.height) throw new Error("The report could not be captured.");
  for (let top = 0; top < canvas.height; top += rows) {
    slice.height = Math.min(rows, canvas.height - top);
    slice.getContext("2d", { willReadFrequently: true }).drawImage(
      canvas, 0, top, canvas.width, slice.height, 0, 0, canvas.width, slice.height
    );
    if (top) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0,
      pageWidth, slice.height * pageWidth / slice.width);
  }

  pdf.save(filename);
}
