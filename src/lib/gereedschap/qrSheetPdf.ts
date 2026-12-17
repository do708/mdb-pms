import { launchBrowserForPdf } from "@/lib/pdf/launchBrowserForPdf";
import {
    generateQrSheetHtml,
    type QrSheetHtmlInput,
} from "@/lib/gereedschap/qrSheetHtml";

export async function generateQrSheetPdf(input: QrSheetHtmlInput): Promise<{
    pdf: Buffer;
    layout: Awaited<ReturnType<typeof generateQrSheetHtml>>["layout"];
}> {
    const { html, layout } = await generateQrSheetHtml(input);
    const browser = await launchBrowserForPdf();
    try {
        const page = await browser.newPage();
        await page.setContent(html, {
            waitUntil: "domcontentloaded",
            timeout: 45_000,
        });
        const pdf = await page.pdf({
            width: `${layout.pageWidthMm}mm`,
            height: `${layout.pageHeightMm}mm`,
            margin: { top: "0", right: "0", bottom: "0", left: "0" },
            printBackground: true,
            preferCSSPageSize: true,
        });
        return { pdf: Buffer.from(pdf), layout };
    } finally {
        await browser.close();
    }
}
