"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Copy } from "lucide-react";
import {
    beugelArtikelenTekst,
    beugelTypeWeergave,
    berekendInstallatieType,
    formaatWeergaveScherm,
    installatieTypeWeergave,
    isHoofdType,
    schermBeugelArtikelen,
    type AanvraagSchermItem,
} from "@/lib/aanvraag/installatieTypes";

export type BeugelkeuzeSchermRij = {
    key: string;
    scherm: string;
    formaat: string;
    installatie: string;
    advies: string;
    override: string | null;
    typeLabel: string;
    plaatsing: string;
};

export function naarBeugelkeuzeSchermRij(
    item: AanvraagSchermItem,
    alle: AanvraagSchermItem[],
    index: number,
    opgeslagenType?: string | null
): BeugelkeuzeSchermRij {
    const typeCode =
        (opgeslagenType || "").trim() ||
        berekendInstallatieType(item, alle);
    const naastIndex = item.naastSchermId
        ? alle.findIndex((x) => x.id === item.naastSchermId)
        : -1;

    return {
        key: item.id || String(index),
        scherm: `Scherm ${index + 1}`,
        formaat: formaatWeergaveScherm(item),
        installatie: beugelTypeWeergave(item),
        advies: beugelArtikelenTekst(schermBeugelArtikelen(item, alle)),
        override:
            typeof item.beugelAdvies === "string" ? item.beugelAdvies : null,
        typeLabel: installatieTypeWeergave(typeCode),
        plaatsing: typeCode
            ? isHoofdType(item, alle)
                ? "Hoofdinstallatie"
                : naastIndex >= 0
                    ? `Vervolginstallatie (${item.monterenKoppeling === "b2b" ? "back-to-back met" : "naast"} scherm ${naastIndex + 1})`
                    : "Vervolginstallatie"
            : "—",
    };
}

function beugelTekst(rij: BeugelkeuzeSchermRij): string {
    if (rij.override !== null) return rij.override;
    return rij.advies;
}

function tabelAlsTekst(schermen: BeugelkeuzeSchermRij[]): string {
    const kop = [
        "Scherm",
        "Formaat",
        "Installatie",
        "Geadviseerde beugels",
        "Type",
        "Plaatsing",
    ];
    const rijen = schermen.map((s) =>
        [
            s.scherm,
            s.formaat || "—",
            s.installatie || "—",
            beugelTekst(s) || "—",
            s.typeLabel || "—",
            s.plaatsing || "—",
        ].join("\t")
    );
    return [kop.join("\t"), ...rijen].join("\n");
}

function tabelAlsHtml(schermen: BeugelkeuzeSchermRij[]): string {
    const cell = (value: string) =>
        value
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    const kop = [
        "Scherm",
        "Formaat",
        "Installatie",
        "Geadviseerde beugels",
        "Type",
        "Plaatsing",
    ]
        .map((k) => `<th>${cell(k)}</th>`)
        .join("");
    const rijen = schermen
        .map(
            (s) =>
                `<tr>${[
                    s.scherm,
                    s.formaat || "—",
                    s.installatie || "—",
                    beugelTekst(s) || "—",
                    s.typeLabel || "—",
                    s.plaatsing || "—",
                ]
                    .map((v) => `<td>${cell(v)}</td>`)
                    .join("")}</tr>`
        )
        .join("");
    return `<table><thead><tr>${kop}</tr></thead><tbody>${rijen}</tbody></table>`;
}

async function kopieerTabel(schermen: BeugelkeuzeSchermRij[]) {
    const tekst = tabelAlsTekst(schermen);
    const html = tabelAlsHtml(schermen);
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        await navigator.clipboard.write([
            new ClipboardItem({
                "text/plain": new Blob([tekst], { type: "text/plain" }),
                "text/html": new Blob([html], { type: "text/html" }),
            }),
        ]);
        return;
    }
    await navigator.clipboard.writeText(tekst);
}

function ExcelTabel({
    titel,
    kolommen,
    children,
    actie,
}: {
    titel: string;
    kolommen: string[];
    children: ReactNode;
    actie?: ReactNode;
}) {
    const kopKleuren = [
        "bg-[#DCEAF7] text-[#244968]",
        "bg-[#E7F0FA] text-[#244968]",
        "bg-[#DDF0EC] text-[#285A50]",
        "bg-[#E8F4E8] text-[#31583B]",
        "bg-[#EEE7F6] text-[#523E68]",
        "bg-[#F5E8F1] text-[#70435C]",
        "bg-[#F8EEDB] text-[#69552D]",
    ];

    return (
        <div className="min-w-0 overflow-hidden rounded-sm border border-[#9BB7D4] bg-white shadow-sm">
            <div className="relative flex items-center bg-[#D6007E] px-2 py-1.5">
                <p className="w-full text-center text-xs font-bold tracking-wide text-white">
                    {titel}
                </p>
                {actie ? (
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
                        {actie}
                    </div>
                ) : null}
            </div>
            <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] table-fixed border-collapse text-xs lg:min-w-0">
                    <colgroup>
                        <col className="w-[9%]" />
                        <col className="w-[8%]" />
                        <col className="w-[16%]" />
                        <col className="w-[39%]" />
                        <col className="w-[9%]" />
                        <col className="w-[19%]" />
                    </colgroup>
                    <thead>
                        <tr>
                            {kolommen.map((k, i) => (
                                <th
                                    key={k}
                                    className={`whitespace-nowrap border border-[#B8C9D8] px-2 py-1 text-left font-semibold ${kopKleuren[i] || kopKleuren[0]}`}
                                >
                                    {k}
                                    <span
                                        className="ml-1 text-[9px] opacity-60"
                                        aria-hidden
                                    >
                                        ▾
                                    </span>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>{children}</tbody>
                </table>
            </div>
        </div>
    );
}

function rijKleur(index: number): string {
    return index % 2 === 1 ? "bg-[#F4F7FA]" : "bg-[#FCFDFE]";
}

function GeadviseerdeBeugelsVeld({
    advies,
    override,
    onChange,
}: {
    advies: string;
    override: string | null;
    onChange?: (value: string | null) => void;
}) {
    const eigenTekst = override !== null;
    const waarde = eigenTekst ? override : advies;
    const veldRef = useRef<HTMLTextAreaElement | null>(null);

    useLayoutEffect(() => {
        const veld = veldRef.current;
        if (!veld) return;

        function pasHoogteAan() {
            const el = veldRef.current;
            if (!el) return;
            el.style.height = "0px";
            const rand = el.offsetHeight - el.clientHeight;
            el.style.height = `${Math.max(el.scrollHeight + rand, 28)}px`;
        }

        pasHoogteAan();
        const parent = veld.parentElement;
        if (!parent) return;
        const observer = new ResizeObserver(pasHoogteAan);
        observer.observe(parent);
        return () => observer.disconnect();
    }, [waarde]);

    if (!onChange) {
        return waarde ? (
            <p className="whitespace-pre-wrap break-words leading-snug">
                {waarde}
            </p>
        ) : (
            <span className="text-gray-400">—</span>
        );
    }

    const toonKruis = eigenTekst || Boolean(waarde);

    return (
        <div className="relative min-w-0">
            {toonKruis ? (
                <button
                    type="button"
                    onClick={() => onChange(eigenTekst ? null : "")}
                    title={eigenTekst ? "Terug naar advies" : "Wissen"}
                    aria-label={eigenTekst ? "Terug naar advies" : "Wissen"}
                    className="absolute top-0.5 right-0.5 z-10 text-slate-400 hover:text-red-500 text-base leading-none px-0.5"
                >
                    ×
                </button>
            ) : null}
            <textarea
                ref={veldRef}
                value={waarde}
                rows={1}
                onChange={(e) => onChange(e.target.value)}
                placeholder={advies || "Geen advies — zelf invullen"}
                className="w-full resize-none overflow-hidden rounded border border-[#C5D4E8] bg-white px-1.5 py-1 pr-5 text-xs text-gray-900 leading-snug whitespace-pre-wrap break-words"
            />
        </div>
    );
}

export default function BeugelkeuzeOverzicht({
    schermen,
    onBeugelAdviesChange,
}: {
    schermen: BeugelkeuzeSchermRij[];
    onBeugelAdviesChange?: (key: string, value: string | null) => void;
}) {
    const [gekopieerd, setGekopieerd] = useState(false);

    if (schermen.length === 0) return null;

    async function kopieer() {
        try {
            await kopieerTabel(schermen);
            setGekopieerd(true);
            window.setTimeout(() => setGekopieerd(false), 2000);
        } catch {
            setGekopieerd(false);
        }
    }

    return (
        <div className="min-w-0">
            <ExcelTabel
                titel="Overzicht types"
                kolommen={[
                    "Scherm",
                    "Formaat",
                    "Installatie",
                    "Geadviseerde beugels",
                    "Type",
                    "Plaatsing",
                ]}
                actie={
                    <button
                        type="button"
                        onClick={() => void kopieer()}
                        title={
                            gekopieerd
                                ? "Tabel gekopieerd"
                                : "Kopieer tabel"
                        }
                        aria-label={
                            gekopieerd
                                ? "Tabel gekopieerd"
                                : "Kopieer tabel"
                        }
                        className="inline-flex h-6 w-6 items-center justify-center rounded text-white hover:bg-white/15"
                    >
                        <Copy className="h-3.5 w-3.5" aria-hidden />
                    </button>
                }
            >
                {schermen.map((s, i) => (
                    <tr key={s.key} className={rijKleur(i)}>
                        <td className="whitespace-nowrap border border-[#C5D4E8] bg-[#EAF2FA]/70 px-2 py-1 font-semibold text-[#1F4E79]">
                            {s.scherm}
                        </td>
                        <td className="whitespace-nowrap border border-[#C5D4E8] bg-[#F1F6FB]/60 px-2 py-1 text-gray-800">
                            {s.formaat || "—"}
                        </td>
                        <td className="border border-[#C5D4E8] bg-[#ECF6F2]/60 px-2 py-1 text-gray-800">
                            {s.installatie || "—"}
                        </td>
                        <td className="border border-[#C5D4E8] bg-[#F1F8F0]/60 px-2 py-1 font-medium text-[#1F4E79] align-top">
                            <GeadviseerdeBeugelsVeld
                                advies={s.advies}
                                override={s.override}
                                onChange={
                                    onBeugelAdviesChange
                                        ? (value) =>
                                              onBeugelAdviesChange(s.key, value)
                                        : undefined
                                }
                            />
                        </td>
                        <td className="border border-[#C5D4E8] bg-[#FAF0F6]/60 px-2 py-1 text-gray-800">
                            <span className="font-semibold text-[#8A3564]">
                                {s.typeLabel}
                            </span>
                        </td>
                        <td className="border border-[#C5D4E8] bg-[#FBF5E8]/60 px-2 py-1 text-gray-800">
                            {s.plaatsing}
                        </td>
                    </tr>
                ))}
            </ExcelTabel>
        </div>
    );
}
