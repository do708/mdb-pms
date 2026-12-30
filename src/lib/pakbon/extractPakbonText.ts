import { existsSync } from "node:fs";
import path from "node:path";
import { extractImages, extractText, getDocumentProxy, renderPageAsImage } from "unpdf";

const MIN_TEXT = 40;
const OCR_PAGE_LIMIT = 4;
const STEP_TIMEOUT_MS = 25_000;
const OCR_START_TIMEOUT_MS = 50_000;
const OCR_READ_TIMEOUT_MS = 35_000;
const MIN_OCR_SIDE = 40;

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

function firstExisting(paths: string[]): string {
    for (const candidate of paths) {
        if (existsSync(candidate)) return candidate;
    }
    throw new Error("OCR-bestanden niet gevonden");
}

function tesseractWorkerPath(): string {
    return firstExisting([
        path.join(
            process.cwd(),
            "node_modules",
            "tesseract.js",
            "src",
            "worker-script",
            "node",
            "index.js"
        ),
        path.join(
            process.cwd(),
            ".next",
            "server",
            "node_modules",
            "tesseract.js",
            "src",
            "worker-script",
            "node",
            "index.js"
        ),
    ]);
}

function tesseractCorePath(): string {
    return firstExisting([
        path.join(process.cwd(), "node_modules", "tesseract.js-core"),
        path.join(
            process.cwd(),
            ".next",
            "server",
            "node_modules",
            "tesseract.js-core"
        ),
    ]);
}

async function createOcrWorker() {
    const { createWorker } = await import("tesseract.js");
    return withTimeout(
        createWorker("nld+eng", 1, {
            workerPath: tesseractWorkerPath(),
            corePath: tesseractCorePath(),
            cachePath: "/tmp/mdb-tesseract",
            logger: () => undefined,
        }),
        OCR_START_TIMEOUT_MS,
        "OCR starten"
    );
}

async function ocrWithWorker(
    worker: Awaited<ReturnType<typeof createOcrWorker>>,
    buffer: Buffer
): Promise<string> {
    const result = await withTimeout(
        worker.recognize(buffer),
        OCR_READ_TIMEOUT_MS,
        "OCR lezen"
    );
    return result.data.text || "";
}

async function ocrImage(buffer: Buffer): Promise<string> {
    const worker = await createOcrWorker();
    try {
        return await ocrWithWorker(worker, buffer);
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
    const worker = await createOcrWorker();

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
                chunks.push(await ocrWithWorker(worker, Buffer.from(rendered)));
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
                    if (
                        (image.width && image.width < MIN_OCR_SIDE)
                        || (image.height && image.height < MIN_OCR_SIDE)
                    ) {
                        continue;
                    }
                    chunks.push(
                        await ocrWithWorker(worker, Buffer.from(image.data))
                    );
                }
            } catch (error) {
                console.error("PAKBON PDF IMAGES", error);
            }
        }
    } finally {
        await withTimeout(worker.terminate(), 5_000, "OCR stoppen").catch(
            () => undefined
        );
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
