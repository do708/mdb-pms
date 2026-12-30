import { extractImages, extractText, getDocumentProxy, renderPageAsImage } from "unpdf";

const MIN_TEXT = 40;
const OCR_PAGE_LIMIT = 4;
const STEP_TIMEOUT_MS = 20_000;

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

async function withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    label: string
): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<T>((_, reject) => {
                timer = setTimeout(() => {
                    reject(new Error(`${label} duurde te lang`));
                }, ms);
            }),
        ]);
    } finally {
        if (timer) clearTimeout(timer);
    }
}

async function ocrImage(buffer: Buffer): Promise<string> {
    const { createWorker } = await import("tesseract.js");
    const worker = await withTimeout(
        createWorker("nld+eng", 1, {
            cachePath: "/tmp/mdb-tesseract",
            logger: () => undefined,
        }),
        STEP_TIMEOUT_MS,
        "OCR starten"
    );
    try {
        const result = await withTimeout(
            worker.recognize(buffer),
            STEP_TIMEOUT_MS,
            "OCR lezen"
        );
        return result.data.text || "";
    } finally {
        await withTimeout(worker.terminate(), 5_000, "OCR stoppen").catch(
            () => undefined
        );
    }
}

async function ocrPdfPages(data: Uint8Array): Promise<string> {
    const pdf = await withTimeout(
        getDocumentProxy(data),
        STEP_TIMEOUT_MS,
        "PDF openen"
    );
    const pages = Math.min(pdf.numPages || 1, OCR_PAGE_LIMIT);
    const chunks: string[] = [];

    try {
        for (let page = 1; page <= pages; page += 1) {
            try {
                const rendered = await withTimeout(
                    renderPageAsImage(pdf, page, {
                        canvasImport: () => import("@napi-rs/canvas"),
                        scale: 2,
                        format: "png",
                    }),
                    STEP_TIMEOUT_MS,
                    "PDF pagina renderen"
                );
                chunks.push(await ocrImage(Buffer.from(rendered)));
                continue;
            } catch (error) {
                console.error("PAKBON PDF RENDER", error);
            }

            try {
                const images = await withTimeout(
                    extractImages(pdf, page, { format: "png" }),
                    STEP_TIMEOUT_MS,
                    "PDF afbeeldingen lezen"
                );
                for (const image of images) {
                    chunks.push(await ocrImage(Buffer.from(image.data)));
                }
            } catch (error) {
                console.error("PAKBON PDF IMAGES", error);
            }
        }
    } finally {
        await withTimeout(
            pdf.loadingTask.destroy(),
            5_000,
            "PDF sluiten"
        ).catch(() => undefined);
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
            const extracted = await withTimeout(
                extractText(new Uint8Array(buffer), {
                    mergePages: true,
                }),
                STEP_TIMEOUT_MS,
                "PDF tekst lezen"
            );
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

export { withTimeout };
