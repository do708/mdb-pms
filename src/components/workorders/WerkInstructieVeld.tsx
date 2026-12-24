"use client";

import { useState } from "react";
import {
    mailHtmlNaarInstructie,
    zetFotoUrlsInTekst,
} from "@/lib/werkInstructie/htmlNaarInstructie";

function clipboardAfbeeldingen(data: DataTransfer): File[] {
    const files: File[] = [];
    const seen = new Set<string>();

    function add(file: File | null) {
        if (!file || !file.type.startsWith("image/")) {
            return;
        }
        const key = `${file.type}:${file.size}:${file.name}`;
        if (seen.has(key)) {
            return;
        }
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
    if (!match) {
        return null;
    }
    const type = match[1];
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    const ext = type.includes("png")
        ? "png"
        : type.includes("webp")
          ? "webp"
          : "jpg";
    return new File([bytes], `mail-foto-${index + 1}.${ext}`, { type });
}

async function uploadFoto(file: File): Promise<string | null> {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
        return null;
    }
    return String(data.url);
}

export default function WerkInstructieVeld({
    value,
    onChange,
}: {
    value: string;
    onChange: (next: string) => void;
}) {
    const [bezig, setBezig] = useState(false);

    async function onPaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
        const html = event.clipboardData.getData("text/html");
        const plain = event.clipboardData.getData("text/plain");
        const clipFotos = clipboardAfbeeldingen(event.clipboardData);
        const heeftHtmlFotos = /<img[\s>]/i.test(html);
        const heeftStructuur =
            html.includes("<table") || html.includes("<a ");

        if (!heeftHtmlFotos && clipFotos.length === 0 && !heeftStructuur) {
            return;
        }

        event.preventDefault();
        const veld = event.currentTarget;
        const start = veld.selectionStart;
        const end = veld.selectionEnd;

        const parsed = html
            ? mailHtmlNaarInstructie(html, plain)
            : { tekst: plain, dataUrls: [] as string[], fotoAantal: 0 };

        const teUploaden: File[] = [];
        parsed.dataUrls.forEach((url, i) => {
            const file = dataUrlNaarFile(url, i);
            if (file) {
                teUploaden.push(file);
            }
        });
        for (const file of clipFotos) {
            teUploaden.push(file);
        }

        setBezig(true);
        try {
            const urls: string[] = [];
            for (const file of teUploaden) {
                const url = await uploadFoto(file);
                if (url) {
                    urls.push(url);
                }
            }
            const omgezet = zetFotoUrlsInTekst(
                parsed.tekst || plain,
                urls
            );
            const next =
                value.slice(0, start) + omgezet + value.slice(end);
            onChange(next);
        } finally {
            setBezig(false);
        }
    }

    return (
        <div className="space-y-1">
            <textarea
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onPaste={onPaste}
                disabled={bezig}
                placeholder={
                    "Plak hier de mail (setups, materialen, foto's en installatie-opmerkingen).\nFoto's uit de mail worden meegenomen."
                }
                className="
                    w-full border border-gray-200 rounded-lg
                    p-3 text-sm text-gray-900 min-h-48 bg-white
                    placeholder:text-gray-400 leading-relaxed
                    font-sans whitespace-pre-wrap
                    disabled:opacity-60
                "
            />
            {bezig ? (
                <p className="text-xs text-indigo-700">
                    Foto&apos;s uit de mail worden geüpload…
                </p>
            ) : null}
        </div>
    );
}
