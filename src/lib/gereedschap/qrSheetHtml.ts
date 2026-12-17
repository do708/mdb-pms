import QRCode from "qrcode";
import { mdbLogoDataUrl } from "@/lib/pdf/mdbBrand";
import {
    computeQrSheetLayout,
    type QrSheetLayoutInput,
} from "@/lib/gereedschap/qrSheetLayout";

export type QrSheetAsset = {
    id: string;
    code: string;
    name: string;
};

export type QrSheetHtmlInput = QrSheetLayoutInput & {
    assets: QrSheetAsset[];
    appUrl: string;
    showLogo: boolean;
    showCut: boolean;
};

function esc(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

async function qrSvg(url: string): Promise<string> {
    const svg = await QRCode.toString(url, {
        type: "svg",
        margin: 1,
        errorCorrectionLevel: "H",
        color: { dark: "#111827", light: "#ffffff" },
    });
    return svg.replace(/<\?xml[^>]*>/, "").trim();
}

export async function generateQrSheetHtml(
    input: QrSheetHtmlInput
): Promise<{ html: string; layout: ReturnType<typeof computeQrSheetLayout> }> {
    const byId = new Map(input.assets.map((a) => [a.id, a]));
    const layout = computeQrSheetLayout(input);
    const base = input.appUrl.replace(/\/$/, "");
    const logo = input.showLogo ? mdbLogoDataUrl() : "";

    const qrByCode = new Map<string, string>();
    for (const asset of input.assets) {
        const url = `${base}/asset/${encodeURIComponent(asset.code)}`;
        qrByCode.set(asset.id, await qrSvg(url));
    }

    const stickerCss = `
      .sticker {
        width: ${layout.stickerWidthMm}mm;
        height: ${layout.stickerHeightMm}mm;
        box-sizing: border-box;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        padding: 1.4mm;
        page-break-inside: avoid;
        break-inside: avoid;
        ${input.showCut ? "border: 0.2mm dashed #94a3b8;" : "border: 0.2mm solid transparent;"}
        background: #fff;
      }
      .sticker.empty { border-color: transparent; background: transparent; }
      .sticker .logo { max-height: 18%; width: auto; max-width: 92%; object-fit: contain; margin-bottom: 0.6mm; }
      .sticker .qr { flex: 1; min-height: 0; width: 100%; display: flex; align-items: center; justify-content: center; }
      .sticker .qr svg { width: 88%; height: 88%; }
      .sticker .name {
        font-family: Arial, Helvetica, sans-serif;
        font-size: 2.1mm;
        line-height: 1.15;
        color: #0a2540;
        text-align: center;
        max-height: 4.6mm;
        overflow: hidden;
        width: 100%;
      }
      .sticker .code {
        font-family: Arial, Helvetica, sans-serif;
        font-size: 2.4mm;
        font-weight: 700;
        color: #0066FF;
        text-align: center;
        white-space: nowrap;
      }
    `;

    const pagesHtml = layout.pages
        .map((cells, pageIndex) => {
            const items = cells
                .map((id) => {
                    if (!id) {
                        return `<div class="sticker empty"></div>`;
                    }
                    const asset = byId.get(id);
                    if (!asset) return `<div class="sticker empty"></div>`;
                    const qr = qrByCode.get(id) || "";
                    return `<div class="sticker">
          ${logo ? `<img class="logo" alt="MDB Networks" src="${logo}" />` : ""}
          <div class="qr">${qr}</div>
          <div class="name">${esc(asset.name)}</div>
          <div class="code">${esc(asset.code)}</div>
        </div>`;
                })
                .join("");
            return `<section class="page" style="width:${layout.pageWidthMm}mm;height:${layout.pageHeightMm}mm;">
        <div class="grid" style="
          top:${layout.marginMm}mm;
          left:${layout.marginMm}mm;
          width:${layout.pageWidthMm - layout.marginMm * 2}mm;
          height:${layout.pageHeightMm - layout.marginMm * 2}mm;
          gap:${layout.gapMm}mm;
          grid-template-columns:repeat(${layout.cols}, ${layout.stickerWidthMm}mm);
          grid-template-rows:repeat(${layout.rows}, ${layout.stickerHeightMm}mm);
        ">${items}</div>
        <div class="folio">MDB Networks · vel ${pageIndex + 1} / ${layout.pageCount}</div>
      </section>`;
        })
        .join("");

    const html = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="UTF-8" />
<title>QR-stickers gereedschap</title>
<style>
  @page { size: ${layout.pageWidthMm}mm ${layout.pageHeightMm}mm; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; }
  .page {
    position: relative;
    page-break-after: always;
    break-after: page;
    overflow: hidden;
  }
  .page:last-child { page-break-after: auto; }
  .grid {
    position: absolute;
    display: grid;
    align-content: start;
    justify-content: start;
  }
  .folio {
    position: absolute;
    right: 4mm;
    bottom: 2.5mm;
    font: 2mm Arial, Helvetica, sans-serif;
    color: #94a3b8;
  }
  ${stickerCss}
</style>
</head>
<body>
${pagesHtml}
</body>
</html>`;

    return { html, layout };
}
