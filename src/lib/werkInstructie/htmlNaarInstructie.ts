"use client";

import { stripWordPlakHtml } from "@/lib/werkInstructie/sanitizeInstructieHtml";

export const FOTO_SLOT_PREFIX = "__MDB_FOTO_";

export function fotoSlot(index: number): string {
    return `${FOTO_SLOT_PREFIX}${index}__`;
}

const IMAGE_FILENAME_RE =
    /^(?:image|img|foto|picture|afbeelding)[\w.-]*\.(?:png|jpe?g|gif|bmp|webp)$/i;

export type MailInstructie = {
    tekst: string;
    dataUrls: string[];
    fotoAantal: number;
};

function isHttpUrl(value: string): boolean {
    return /^https?:\/\//i.test(value.trim());
}

function isDataUrl(value: string): boolean {
    return /^data:image\//i.test(value.trim());
}

/** Zet HTML uit Outlook/mail om naar leesbare instructietekst (tabellen + fotolinks). */
export function htmlNaarInstructie(html: string, plain: string): string {
    return mailHtmlNaarInstructie(html, plain).tekst;
}

export function mailHtmlNaarInstructie(
    html: string,
    plain: string
): MailInstructie {
    const leeg: MailInstructie = {
        tekst: plain,
        dataUrls: [],
        fotoAantal: 0,
    };

    if (typeof window === "undefined" || !html.trim()) {
        return leeg;
    }

    try {
        const doc = new DOMParser().parseFromString(
            stripWordPlakHtml(html),
            "text/html"
        );
        const regels: string[] = [];
        const dataUrls: string[] = [];
        let fotoAantal = 0;
        let regel = "";

        function flushRegel() {
            const t = regel.replace(/[ \t]+/g, " ").trim();
            if (t && !IMAGE_FILENAME_RE.test(t)) {
                regels.push(t);
            }
            regel = "";
        }

        function pushFoto(src: string) {
            flushRegel();
            const trim = src.trim();
            if (isHttpUrl(trim)) {
                regels.push(trim);
                return;
            }
            if (isDataUrl(trim)) {
                dataUrls.push(trim);
            }
            regels.push(fotoSlot(fotoAantal));
            fotoAantal += 1;
        }

        function walk(node: Node) {
            if (node.nodeType === Node.TEXT_NODE) {
                const raw = node.textContent || "";
                if (IMAGE_FILENAME_RE.test(raw.trim())) {
                    return;
                }
                regel += raw;
                return;
            }

            if (!(node instanceof HTMLElement)) {
                node.childNodes.forEach(walk);
                return;
            }

            const tag = node.tagName.toLowerCase();

            if (tag === "style" || tag === "script") {
                return;
            }

            if (tag === "br") {
                flushRegel();
                return;
            }

            if (tag === "table") {
                flushRegel();
                const rijen = Array.from(
                    node.querySelectorAll(
                        ":scope > tbody > tr, :scope > thead > tr, :scope > tr"
                    )
                );
                const bron = rijen.length
                    ? rijen
                    : Array.from(node.querySelectorAll("tr"));
                for (const tr of bron) {
                    const cellen = Array.from(tr.querySelectorAll("th,td")).map(
                        (cel) => {
                            const links = Array.from(cel.querySelectorAll("a[href]"))
                                .map((a) => a.getAttribute("href") || "")
                                .filter((href) => isHttpUrl(href));
                            const tekst = (cel.textContent || "")
                                .replace(/\s+/g, " ")
                                .trim();
                            if (links.length && /^foto\s*link$/i.test(tekst)) {
                                return links[0];
                            }
                            if (
                                links.length
                                && tekst
                                && !tekst.includes(links[0])
                            ) {
                                return [tekst, ...links]
                                    .filter(Boolean)
                                    .join(" ");
                            }
                            return tekst || links[0] || "";
                        }
                    );
                    if (cellen.some(Boolean)) {
                        regels.push(cellen.join("\t"));
                    }
                    const imgs = Array.from(tr.querySelectorAll("img"));
                    for (const img of imgs) {
                        pushFoto(img.getAttribute("src") || "");
                    }
                }
                regels.push("");
                return;
            }

            if (tag === "a") {
                const href = node.getAttribute("href") || "";
                const tekst = (node.textContent || "")
                    .replace(/\s+/g, " ")
                    .trim();
                if (isHttpUrl(href)) {
                    if (!tekst || /^foto\s*link$/i.test(tekst)) {
                        regel += href;
                    } else if (!tekst.includes(href)) {
                        regel += `${tekst} ${href}`;
                    } else {
                        regel += tekst;
                    }
                    return;
                }
            }

            if (tag === "img") {
                pushFoto(node.getAttribute("src") || "");
                return;
            }

            if (["p", "div", "h1", "h2", "h3", "li", "tr"].includes(tag)) {
                flushRegel();
                node.childNodes.forEach(walk);
                flushRegel();
                return;
            }

            node.childNodes.forEach(walk);
        }

        walk(doc.body);
        flushRegel();

        const omgezet = regels
            .join("\n")
            .replace(/\n{3,}/g, "\n\n")
            .trim();

        if (omgezet.length > 0) {
            return { tekst: omgezet, dataUrls, fotoAantal };
        }
    } catch {
        // val terug op plain
    }

    return leeg;
}

export function zetFotoUrlsInTekst(tekst: string, urls: string[]): string {
    if (!tekst && urls.length === 0) {
        return "";
    }
    let rest = [...urls];
    let out = tekst.replace(
        new RegExp(`${FOTO_SLOT_PREFIX}(\\d+)__`, "g"),
        () => rest.shift() || ""
    );
    out = out
        .split("\n")
        .map((regel) => {
            if (IMAGE_FILENAME_RE.test(regel.trim()) && rest.length) {
                return rest.shift() as string;
            }
            return regel;
        })
        .join("\n");
    if (rest.length) {
        out = [out.trim(), ...rest].filter(Boolean).join("\n\n");
    }
    return out.replace(/\n{3,}/g, "\n\n").trim();
}
