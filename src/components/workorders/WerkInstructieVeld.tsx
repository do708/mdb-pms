"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
    Bold,
    Highlighter,
    ImagePlus,
    Italic,
    List,
    ListOrdered,
    Strikethrough,
    Underline,
} from "lucide-react";
import {
    plainNaarInstructieHtml,
    sanitizeInstructieHtml,
    stripWordPlakHtml,
} from "@/lib/werkInstructie/sanitizeInstructieHtml";

function clipboardAfbeeldingen(data: DataTransfer): File[] {
    const files: File[] = [];
    const seen = new Set<string>();

    function add(file: File | null) {
        if (!file || !file.type.startsWith("image/")) {
            return;
        }
        const key = `${file.type}:${file.size}:${file.name}`;
        if (seen.has(key)) return;
        seen.add(key);
        files.push(file);
    }

    for (const item of Array.from(data.items || [])) {
        if (item.kind === "file") {
            add(item.getAsFile());
        }
    }
    for (const file of Array.from(data.files || [])) {
        add(file);
    }
    return files;
}

function dataUrlNaarFile(dataUrl: string, index: number): File | null {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) return null;
    const type = match[1];
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    const ext = type.includes("png") ? "png" : "jpg";
    return new File([bytes], `mail-foto-${index + 1}.${ext}`, { type });
}

async function uploadFoto(file: File): Promise<string | null> {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) return null;
    return String(data.url);
}

function Knop({
    title,
    active,
    onClick,
    children,
}: {
    title: string;
    active?: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            title={title}
            onMouseDown={(e) => {
                e.preventDefault();
                onClick();
            }}
            className={`
                inline-flex h-8 w-8 items-center justify-center rounded-md
                border text-gray-700
                ${
                    active
                        ? "border-indigo-300 bg-indigo-100 text-indigo-900"
                        : "border-transparent bg-white hover:bg-gray-50"
                }
            `}
        >
            {children}
        </button>
    );
}

export default function WerkInstructieVeld({
    value,
    onChange,
}: {
    value: string;
    onChange: (next: string) => void;
}) {
    const ref = useRef<HTMLDivElement | null>(null);
    const fotoRef = useRef<HTMLInputElement | null>(null);
    const [bezig, setBezig] = useState(false);
    const [actief, setActief] = useState<Record<string, boolean>>({});

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (document.activeElement === el) return;
        const html = value ? plainNaarInstructieHtml(value) : "";
        if (el.innerHTML !== html) {
            el.innerHTML = html;
        }
    }, [value]);

    function emit() {
        const el = ref.current;
        if (!el) return;
        onChange(sanitizeInstructieHtml(el.innerHTML));
    }

    async function voegFotosToe(files: File[]) {
        const fotos = files.filter((f) => f.type.startsWith("image/"));
        if (fotos.length === 0) {
            return;
        }
        setBezig(true);
        try {
            ref.current?.focus();
            for (const file of fotos) {
                const url = await uploadFoto(file);
                if (!url) {
                    continue;
                }
                document.execCommand(
                    "insertHTML",
                    false,
                    `<p><img src="${url}" alt="${file.name.replace(/"/g, "")}"></p>`
                );
            }
            emit();
        } finally {
            setBezig(false);
        }
    }

    function cmd(command: string, extra?: string) {
        document.execCommand("styleWithCSS", false, "true");
        document.execCommand(command, false, extra);
        emit();
        syncActief();
    }

    function kleurIsMarkering(value: string): boolean {
        const v = value.replace(/\s/g, "").toLowerCase();
        if (!v || v === "transparent" || v === "rgba(0,0,0,0)") {
            return false;
        }
        return (
            v.includes("253,224,71")
            || v.includes("#fde047")
            || v.includes("yellow")
            || v.includes("255,255,0")
            || v.includes("254,240,138")
        );
    }

    function selectieIsGemarkeerd(): boolean {
        try {
            const hilite = document.queryCommandValue("hiliteColor");
            const back = document.queryCommandValue("backColor");
            if (kleurIsMarkering(hilite) || kleurIsMarkering(back)) {
                return true;
            }
        } catch {
            // negeren
        }
        const sel = window.getSelection();
        const node = sel?.anchorNode;
        const el =
            node instanceof Element
                ? node
                : node?.parentElement;
        return Boolean(
            el?.closest("mark")
            || el?.closest('[style*="background"]')
        );
    }

    function toggleMarkeren() {
        document.execCommand("styleWithCSS", false, "true");
        if (selectieIsGemarkeerd()) {
            document.execCommand("hiliteColor", false, "transparent");
            document.execCommand("backColor", false, "transparent");
            const sel = window.getSelection();
            const el =
                sel?.anchorNode instanceof Element
                    ? sel.anchorNode
                    : sel?.anchorNode?.parentElement;
            const mark = el?.closest("mark");
            if (mark && ref.current?.contains(mark)) {
                const parent = mark.parentNode;
                while (mark.firstChild) {
                    parent?.insertBefore(mark.firstChild, mark);
                }
                mark.remove();
            }
        } else {
            document.execCommand("hiliteColor", false, "#fde047");
        }
        emit();
        syncActief();
    }

    function syncActief() {
        try {
            setActief({
                bold: document.queryCommandState("bold"),
                italic: document.queryCommandState("italic"),
                underline: document.queryCommandState("underline"),
                strikeThrough: document.queryCommandState("strikeThrough"),
                highlight: selectieIsGemarkeerd(),
            });
        } catch {
            setActief((prev) => ({
                ...prev,
                highlight: selectieIsGemarkeerd(),
            }));
        }
    }

    async function onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
        const html = event.clipboardData.getData("text/html");
        const plain = event.clipboardData.getData("text/plain");
        const clipFotos = clipboardAfbeeldingen(event.clipboardData);
        if (!html && clipFotos.length === 0) {
            return;
        }
        event.preventDefault();
        setBezig(true);
        try {
            let nextHtml = html ? stripWordPlakHtml(html) : "";
            if (!nextHtml.trim()) {
                nextHtml = `<p>${plain.replace(/\n/g, "<br>")}</p>`;
            }
            const dataUrls = Array.from(
                nextHtml.matchAll(/src="(data:image\/[^"]+)"/gi)
            ).map((m) => m[1]);
            const teUploaden: File[] = [];
            dataUrls.forEach((url, i) => {
                const file = dataUrlNaarFile(url, i);
                if (file) teUploaden.push(file);
            });
            for (const file of clipFotos) {
                teUploaden.push(file);
            }
            const urls: string[] = [];
            for (const file of teUploaden) {
                const url = await uploadFoto(file);
                if (url) urls.push(url);
            }
            let urlIndex = 0;
            nextHtml = nextHtml.replace(
                /src="data:image\/[^"]+"/gi,
                () => {
                    const url = urls[urlIndex];
                    urlIndex += 1;
                    return url ? `src="${url}"` : 'src=""';
                }
            );
            const restUrls = urls.slice(urlIndex);
            if (restUrls.length) {
                nextHtml += restUrls
                    .map((url) => `<p><img src="${url}" alt="Foto"></p>`)
                    .join("");
            }
            nextHtml = nextHtml.replace(
                />\s*(?:image|img|foto)[\w.-]*\.(?:png|jpe?g|gif|bmp|webp)\s*</gi,
                "><"
            );
            document.execCommand(
                "insertHTML",
                false,
                sanitizeInstructieHtml(nextHtml)
            );
            emit();
        } finally {
            setBezig(false);
        }
    }

    return (
        <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center gap-0.5 border-b border-gray-100 bg-gray-50 px-1.5 py-1">
                <Knop title="Vet" active={actief.bold} onClick={() => cmd("bold")}>
                    <Bold size={15} />
                </Knop>
                <Knop
                    title="Cursief"
                    active={actief.italic}
                    onClick={() => cmd("italic")}
                >
                    <Italic size={15} />
                </Knop>
                <Knop
                    title="Onderstrepen"
                    active={actief.underline}
                    onClick={() => cmd("underline")}
                >
                    <Underline size={15} />
                </Knop>
                <Knop
                    title="Doorhalen"
                    active={actief.strikeThrough}
                    onClick={() => cmd("strikeThrough")}
                >
                    <Strikethrough size={15} />
                </Knop>
                <Knop
                    title={
                        actief.highlight
                            ? "Markering weghalen"
                            : "Markeren"
                    }
                    active={actief.highlight}
                    onClick={toggleMarkeren}
                >
                    <Highlighter size={15} />
                </Knop>
                <span className="mx-1 h-5 w-px bg-gray-200" />
                <Knop title="Opsomming" onClick={() => cmd("insertUnorderedList")}>
                    <List size={15} />
                </Knop>
                <Knop
                    title="Genummerde lijst"
                    onClick={() => cmd("insertOrderedList")}
                >
                    <ListOrdered size={15} />
                </Knop>
                <span className="mx-1 h-5 w-px bg-gray-200" />
                <Knop
                    title="Foto's uploaden"
                    onClick={() => fotoRef.current?.click()}
                >
                    <ImagePlus size={15} />
                </Knop>
                <input
                    ref={fotoRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        e.target.value = "";
                        if (files.length) {
                            void voegFotosToe(files);
                        }
                    }}
                />
            </div>
            <div
                ref={ref}
                contentEditable
                suppressContentEditableWarning
                data-placeholder="Plak hier de mail of typ de instructie. Selecteer tekst om vet, cursief, doorhalen of markeren te gebruiken."
                onInput={emit}
                onPaste={(e) => void onPaste(e)}
                onDragOver={(e) => {
                    if (
                        Array.from(e.dataTransfer?.types || []).includes(
                            "Files"
                        )
                    ) {
                        e.preventDefault();
                    }
                }}
                onDrop={(e) => {
                    const files = Array.from(e.dataTransfer.files || []).filter(
                        (f) => f.type.startsWith("image/")
                    );
                    if (files.length) {
                        e.preventDefault();
                        void voegFotosToe(files);
                    }
                }}
                onMouseUp={syncActief}
                onKeyUp={syncActief}
                className="
                    werk-instructie-editor
                    min-h-48 max-h-[32rem] overflow-y-auto
                    px-3 py-2.5 text-sm text-gray-900 leading-relaxed
                    focus:outline-none
                    empty:before:content-[attr(data-placeholder)]
                    empty:before:text-gray-400
                    empty:before:pointer-events-none
                "
            />
            {bezig ? (
                <p className="px-3 py-1.5 text-xs text-indigo-700 border-t border-gray-100">
                    Foto&apos;s uit de mail worden geüpload…
                </p>
            ) : null}
        </div>
    );
}
