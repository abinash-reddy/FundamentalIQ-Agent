/** Writes a small text PDF so extraction is tested on real PDF bytes. The content is invented. */
export function makePdf(pages: [text: string, x: number, y: number][][]): Uint8Array {
  const objects: string[] = [];
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  objects.push("<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  pages.forEach((items, i) => {
    const stream = items.map(([s, x, y]) => `BT /F1 9 Tf 1 0 0 1 ${x} ${y} Tm (${s.replace(/([()\\])/g, "\\$1")}) Tj ET`).join("\n");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const pos = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}
export const samplePdf = () => makePdf([
  [["Synthetic Works Limited annual report. This is an invented test document.", 40, 780]],
  [
    ["Consolidated Balance Sheet as at 31 March 2025", 40, 800], ["(Rs. in lakhs)", 440, 786], ["Particulars", 40, 770], ["Note", 300, 770], ["31 March 2025", 360, 770], ["31 March 2024", 470, 770],
    ["Total assets", 40, 740], ["1,50,000.00", 360, 740], ["1,40,000.00", 470, 740],
    ["Total current liabilities", 40, 725], ["12", 300, 725], ["40,000.00", 360, 725], ["40,000.00", 470, 725],
  ],
]);
