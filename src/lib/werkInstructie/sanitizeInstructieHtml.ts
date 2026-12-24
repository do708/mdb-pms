const TOEGESTANE_TAGS = new Set([
    "P",
    "BR",
    "DIV",
    "SPAN",
    "STRONG",
    "B",
    "EM",
    "I",
    "U",
    "S",
    "STRIKE",
    "DEL",
    "MARK",
    "UL",
    "OL",
    "LI",
    "TABLE",
    "THEAD",
    "TBODY",
    "TR",
    "TH",
    "TD",
    "A",
    "IMG",
    "H2",
    "H3",
    "BLOCKQUOTE",
]);

const TOEGESTANE_STIJL = /^(background-color|color|text-decoration|font-weight|font-style)$/i;

export function instructieIsHtml(value: string | null | undefined): boolean {
    const tekst = (value || "").trim();
    if (!tekst) {
        return false;
    }
    return /<\/?(p|div|span|strong|b|em|i|u|s|mark|table|ul|ol|li|h[23]|br|img)\b/i.test(
        tekst
    );
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

export function plainNaarInstructieHtml(value: string): string {
    const trim = value.trim();
    if (!trim) {
        return "";
    }
    if (instructieIsHtml(trim)) {
        return sanitizeInstructieHtml(trim);
    }
    return `<p>${escapeHtml(value).replace(/\n/g, "<br>")}</p>`;
}

function schoonStijl(value: string): string {
    return value
        .split(";")
        .map((deel) => deel.trim())
        .filter(Boolean)
        .filter((deel) => {
            const naam = deel.split(":")[0]?.trim() || "";
            return TOEGESTANE_STIJL.test(naam);
        })
        .join("; ");
}

function schoonAttributen(el: HTMLElement) {
    const tag = el.tagName;
    const keep = new Map<string, string>();
    if (tag === "A") {
        const href = el.getAttribute("href") || "";
        if (/^(https?:|mailto:)/i.test(href)) {
            keep.set("href", href);
            keep.set("target", "_blank");
            keep.set("rel", "noopener noreferrer");
        }
    }
    if (tag === "IMG") {
        const src = el.getAttribute("src") || "";
        if (
            /^https?:\/\//i.test(src)
            || src.startsWith("/api/files")
        ) {
            keep.set("src", src);
            const alt = el.getAttribute("alt") || "";
            if (alt) keep.set("alt", alt);
        }
    }
    const stijl = schoonStijl(el.getAttribute("style") || "");
    if (stijl) {
        keep.set("style", stijl);
    }
    for (const naam of [...el.attributes].map((a) => a.name)) {
        el.removeAttribute(naam);
    }
    for (const [naam, waarde] of keep) {
        el.setAttribute(naam, waarde);
    }
}

export function sanitizeInstructieHtml(html: string): string {
    if (typeof window === "undefined" || !html.trim()) {
        return html.trim() ? html : "";
    }
    try {
        const doc = new DOMParser().parseFromString(
            `<div id="mdb-root">${html}</div>`,
            "text/html"
        );
        const root = doc.getElementById("mdb-root");
        if (!root) {
            return "";
        }

        function schoon(el: Element) {
            for (const child of [...el.children]) {
                if (!TOEGESTANE_TAGS.has(child.tagName)) {
                    while (child.firstChild) {
                        el.insertBefore(child.firstChild, child);
                    }
                    child.remove();
                    schoon(el);
                    return;
                }
                schoonAttributen(child as HTMLElement);
                if (child.tagName === "IMG" && !child.getAttribute("src")) {
                    child.remove();
                    continue;
                }
                schoon(child);
            }
        }

        schoon(root);
        return root.innerHTML.trim();
    } catch {
        return escapeHtml(html);
    }
}
