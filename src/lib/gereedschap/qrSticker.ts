import QRCode from "qrcode";
import sharp from "sharp";

import { loadMdbLogoPng } from "@/lib/pdf/mdbBrand";

/** Eén PNG: MDB-logo in de header, QR eronder. */
export async function renderMdbQrSticker(
    url: string,
    label?: string
): Promise<Buffer> {
    const qrSize = 640;
    const padX = 48;
    const padTop = 40;
    const gap = 28;
    const contentW = 640;
    const logoMaxH = 120;
    const labelH = label ? 52 : 24;

    const logoPng = await sharp(loadMdbLogoPng())
        .resize({
            width: contentW,
            height: logoMaxH,
            fit: "inside",
            withoutEnlargement: true,
        })
        .png()
        .toBuffer();
    const logoMeta = await sharp(logoPng).metadata();
    const logoW = logoMeta.width ?? contentW;
    const logoH = logoMeta.height ?? logoMaxH;

    const qr = await QRCode.toBuffer(url, {
        type: "png",
        width: qrSize,
        margin: 1,
        errorCorrectionLevel: "H",
        color: { dark: "#111827", light: "#ffffff" },
    });

    const width = padX * 2 + contentW;
    const height = padTop + logoH + gap + qrSize + labelH + padTop;
    const qrTop = padTop + logoH + gap;
    const qrLeft = Math.round((width - qrSize) / 2);

    const overlays: sharp.OverlayOptions[] = [
        {
            input: logoPng,
            top: padTop,
            left: Math.round((width - logoW) / 2),
        },
        { input: qr, top: qrTop, left: qrLeft },
    ];

    if (label) {
        const safe = label
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
        const svg = Buffer.from(
            `<svg width="${width}" height="${labelH}" xmlns="http://www.w3.org/2000/svg">
                <text x="50%" y="70%" text-anchor="middle"
                    font-family="Arial, Helvetica, sans-serif"
                    font-size="28" font-weight="700" fill="#0066FF">${safe}</text>
            </svg>`
        );
        overlays.push({
            input: svg,
            top: qrTop + qrSize + 4,
            left: 0,
        });
    }

    return sharp({
        create: {
            width,
            height,
            channels: 4,
            background: { r: 255, g: 255, b: 255, alpha: 1 },
        },
    })
        .composite(overlays)
        .png()
        .toBuffer();
}
