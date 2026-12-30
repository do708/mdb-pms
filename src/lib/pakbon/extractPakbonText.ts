import { extractImages, extractText, getDocumentProxy, renderPageAsImage } from "unpdf";

const MIN_TEXT = 40;

function isPdf(contentType: string, filename: string): boolean {
    return (
        contentType.includes("pdf")
        || filename.toLowerCase().endsWith(".pdf")
    );
}

function isImage(contentType: string, filename: string): boolean {
    return (
        contentType.startsWith("image/")
        || /\.(png|jpe?g|webp|gif|tif{1,2}|bmp)$/i.test(filename)
    );
}

async function ocrImage(buffer: Buffer): Promise<string> {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("nld+eng");
    try {
        const result = await worker.recognize(buffer);
        return result.data.text || "";
    } finally {
        await worker.terminate();
    }
}

async function ocrPdfPages(data: Uint8Array): Promise<string> {
    const pdf = await getDocumentProxy(data);
    const pages = Math.min(pdf.numPages || 1, 8);
    const chunks: string[] = [];

    try {
        for (let page = 1; page <= pages; page += 1) {
            try {
                const rendered = await renderPageAsImage(pdf, page, {
                    canvasImport: () => import("@napi-rs/canvas"),
                    scale: 2,
                    format: "png",
                });
                chunks.push(await ocrImage(Buffer.from(rendered)));
                continue;
            } catch (error) {
                console.error("PAKBON PDF RENDER", error);
            }

            try {
                const images = await extractImages(pdf, page, { format: "png" });
                for (const image of images) {
                    chunks.push(await ocrImage(Buffer.from(image.data)));
                }
            } catch (error) {
                console.error("PAKBON PDF IMAGES", error);
            }
        }
    } finally {
        await pdf.loadingTask.destroy();
    }

    return chunks.join("\n");
}

export async function extractPakbonText(
    buffer: Buffer,
    contentType: string,
    filename: string
): Promise<string> {
    const type = (contentType || "").toLowerCase();
    const name = filename || "";

    if (isPdf(type, name)) {
        let text = "";
        try {
            const extracted = await extractText(new Uint8Array(buffer), {
                mergePages: true,
            });
            text = Array.isArray(extracted.text)
                ? extracted.text.join("\n")
                : String(extracted.text || "");
        } catch (error) {
            console.error("PAKBON PDF TEXT", error);
        }

        if (text.replace(/\s+/g, "").length >= MIN_TEXT) {
            return text;
        }

        const ocr = await ocrPdfPages(new Uint8Array(buffer));
        return [text, ocr].filter(Boolean).join("\n");
    }

    if (isImage(type, name)) {
        return ocrImage(buffer);
    }

    return buffer.toString("utf8");
}
