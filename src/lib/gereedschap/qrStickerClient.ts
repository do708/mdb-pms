"use client";

import QRCode from "qrcode";

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Afbeelding laden mislukt"));
        img.src = src;
    });
}

/** PNG-sticker in de browser: MDB-logo, QR, assetcode. */
export async function renderMdbQrStickerBlob(
    pageUrl: string,
    code: string
): Promise<Blob> {
    const qrData = await QRCode.toDataURL(pageUrl, {
        width: 640,
        margin: 1,
        errorCorrectionLevel: "H",
        color: { dark: "#111827", light: "#ffffff" },
    });

    const [logo, qr] = await Promise.all([
        loadImage("/images/MDB-Logo.png"),
        loadImage(qrData),
    ]);

    const padX = 48;
    const padTop = 40;
    const gap = 28;
    const contentW = 640;
    const logoMaxH = 120;
    const labelH = 52;
    const qrSize = 640;

    const logoScale = Math.min(contentW / logo.width, logoMaxH / logo.height, 1);
    const logoW = Math.round(logo.width * logoScale);
    const logoH = Math.round(logo.height * logoScale);

    const width = padX * 2 + contentW;
    const height = padTop + logoH + gap + qrSize + labelH + padTop;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas niet beschikbaar");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(logo, Math.round((width - logoW) / 2), padTop, logoW, logoH);
    const qrTop = padTop + logoH + gap;
    ctx.drawImage(qr, Math.round((width - qrSize) / 2), qrTop, qrSize, qrSize);
    ctx.fillStyle = "#0066FF";
    ctx.font = "700 28px Arial, Helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(code, width / 2, qrTop + qrSize + 36);

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("PNG maken mislukt"))),
            "image/png"
        );
    });
    return blob;
}

export async function downloadMdbQrSticker(pageUrl: string, code: string) {
    const blob = await renderMdbQrStickerBlob(pageUrl, code);
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `${code}-qr.png`;
    a.click();
    URL.revokeObjectURL(href);
}

export function assetStatusUrl(code: string): string {
    if (typeof window === "undefined") return `/asset/${code}`;
    return `${window.location.origin}/asset/${code}`;
}
