"use client";

import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import VoorraadLijst from "@/components/voorraad/VoorraadLijst";
import type { VoorraadPakbonDto } from "@/components/voorraad/PakbonnenBlok";
import {
    stockItemLabel,
    type VoorraadItemDto,
    type VoorraadItemFields,
} from "@/lib/voorraad/serialize";

type Tab = "lijst" | "pakbonnen";

function nlDate(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

function pakbonNaam(pakbon: VoorraadPakbonDto) {
    return pakbon.originalName || pakbon.filename || "Pakbon";
}

export default function VoorraadKlantShell({
    items,
    pakbonnen,
    canEdit = false,
    busy,
    countedAt,
    onAdd,
    onUpdate,
    onAdjust,
    onCountList,
    onPrint,
    onDelete,
    onDeleteLog,
    onDeletePakbon,
}: {
    items: VoorraadItemDto[];
    pakbonnen: VoorraadPakbonDto[];
    canEdit?: boolean;
    busy?: boolean;
    countedAt?: string | null;
    onAdd?: (
        fields: VoorraadItemFields,
        quantity: number,
        serialNumbers?: string[]
    ) => Promise<void>;
    onUpdate?: (itemId: string, fields: VoorraadItemFields) => Promise<void>;
    onAdjust?: (
        itemId: string,
        delta: number,
        destination: string,
        silent?: boolean
    ) => Promise<void>;
    onCountList?: () => Promise<void>;
    onPrint?: () => void;
    onDelete?: (itemId: string) => Promise<void>;
    onDeleteLog?: (itemId: string, movementId: string) => Promise<void>;
    onDeletePakbon?: (pakbonId: string) => Promise<void>;
}) {
    const [tab, setTab] = useState<Tab>("lijst");
    const [gekozenId, setGekozenId] = useState<string | null>(null);
    const recent = pakbonnen[0] || null;
    const gekozen =
        pakbonnen.find((pakbon) => pakbon.id === (gekozenId || recent?.id))
        || recent;

    const artikelen = useMemo(() => {
        if (!gekozen) return [];
        return items.filter((item) => item.pakbonId === gekozen.id);
    }, [items, gekozen]);

    const tabs: { id: Tab; label: string }[] = [
        { id: "lijst", label: "Voorraadlijst" },
        { id: "pakbonnen", label: "Pakbonnen" },
    ];

    return (
        <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)] print:block">
            <aside className="print:hidden">
                <nav className="flex gap-2 md:flex-col">
                    {tabs.map((item) => {
                        const active = tab === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setTab(item.id)}
                                className={`
                                    rounded-xl border px-3 py-2 text-left text-sm font-semibold
                                    ${
                                        active
                                            ? "border-sky-500 bg-sky-50 text-sky-900"
                                            : "border-slate-200 bg-white text-slate-700"
                                    }
                                `}
                            >
                                {item.label}
                                {item.id === "pakbonnen" && pakbonnen.length > 0
                                    ? ` (${pakbonnen.length})`
                                    : ""}
                            </button>
                        );
                    })}
                </nav>
            </aside>

            <div className="min-w-0">
                {tab === "lijst" ? (
                    <VoorraadLijst
                        items={items}
                        canEdit={canEdit}
                        busy={busy}
                        countedAt={countedAt}
                        onAdd={onAdd}
                        onUpdate={onUpdate}
                        onAdjust={onAdjust}
                        onCountList={onCountList}
                        onPrint={onPrint}
                        onDelete={onDelete}
                        onDeleteLog={onDeleteLog}
                    />
                ) : (
                    <div className="space-y-3 print:hidden">
                        {pakbonnen.length === 0 ? (
                            <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
                                Nog geen pakbonnen bij deze opdrachtgever.
                            </p>
                        ) : null}

                        {gekozen ? (
                            <article className="rounded-xl border border-sky-200 bg-white p-4">
                                <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">
                                    {gekozen.id === recent?.id
                                        ? "Meest recente pakbon"
                                        : "Pakbon"}
                                </p>
                                <h2 className="mt-1 text-lg font-semibold text-slate-900">
                                    {pakbonNaam(gekozen)}
                                </h2>
                                <p className="mt-1 text-sm text-slate-600">
                                    {nlDate(gekozen.createdAt)}
                                </p>
                                <p className="mt-2 text-sm text-slate-800">
                                    <span className="font-semibold">
                                        Project / opmerking:{" "}
                                    </span>
                                    {gekozen.project || "Geen project of opmerking"}
                                </p>
                                <div className="mt-3 flex items-center gap-3">
                                    <a
                                        href={gekozen.viewUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-block text-sm font-semibold text-sky-700 hover:underline"
                                    >
                                        Pakbon openen
                                    </a>
                                    {canEdit && onDeletePakbon ? (
                                        <button
                                            type="button"
                                            title="Pakbon verwijderen"
                                            disabled={busy}
                                            onClick={() => {
                                                if (
                                                    !window.confirm(
                                                        `Pakbon ${pakbonNaam(gekozen)} verwijderen? Het bestand wordt ook van de NAS gehaald.`
                                                    )
                                                ) {
                                                    return;
                                                }
                                                void onDeletePakbon(gekozen.id);
                                            }}
                                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                        >
                                            <Trash2
                                                className="h-4 w-4"
                                                aria-hidden
                                            />
                                            <span className="sr-only">
                                                Pakbon verwijderen
                                            </span>
                                        </button>
                                    ) : null}
                                </div>
                                <div className="mt-4">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                        Artikelen van deze pakbon
                                    </p>
                                    {artikelen.length === 0 ? (
                                        <p className="mt-2 text-sm text-slate-500">
                                            Nog geen artikelen van deze pakbon
                                            op de voorraadlijst.
                                        </p>
                                    ) : (
                                        <ul className="mt-2 space-y-1">
                                            {artikelen.map((item) => (
                                                <li
                                                    key={item.id}
                                                    className="rounded-lg border border-slate-100 px-3 py-2 text-sm"
                                                >
                                                    <span className="font-medium">
                                                        {stockItemLabel(item)}
                                                    </span>
                                                    {item.serialNumber ? (
                                                        <span className="ml-2 font-mono text-slate-600">
                                                            S/N {item.serialNumber}
                                                        </span>
                                                    ) : (
                                                        <span className="ml-2 text-slate-500">
                                                            {item.quantity} stuks
                                                        </span>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </article>
                        ) : null}

                        {pakbonnen.length > 1 ? (
                            <div className="rounded-xl border border-slate-200 bg-white p-3">
                                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Alle pakbonnen
                                </p>
                                <ul className="space-y-1">
                                    {pakbonnen.map((pakbon) => {
                                        const active = gekozen?.id === pakbon.id;
                                        return (
                                            <li
                                                key={pakbon.id}
                                                className="flex items-center gap-2"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setGekozenId(pakbon.id)
                                                    }
                                                    className={`
                                                        min-w-0 flex-1 rounded-lg px-3 py-2 text-left
                                                        ${
                                                            active
                                                                ? "bg-sky-50"
                                                                : "hover:bg-slate-50"
                                                        }
                                                    `}
                                                >
                                                    <p className="text-sm font-medium text-slate-800">
                                                        {pakbonNaam(pakbon)}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {nlDate(pakbon.createdAt)}
                                                        {pakbon.project
                                                            ? ` · ${pakbon.project}`
                                                            : ""}
                                                    </p>
                                                </button>
                                                {canEdit && onDeletePakbon ? (
                                                    <button
                                                        type="button"
                                                        title="Pakbon verwijderen"
                                                        disabled={busy}
                                                        onClick={() => {
                                                            if (
                                                                !window.confirm(
                                                                    `Pakbon ${pakbonNaam(pakbon)} verwijderen? Het bestand wordt ook van de NAS gehaald.`
                                                                )
                                                            ) {
                                                                return;
                                                            }
                                                            void onDeletePakbon(
                                                                pakbon.id
                                                            );
                                                        }}
                                                        className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                                    >
                                                        <Trash2
                                                            className="h-4 w-4"
                                                            aria-hidden
                                                        />
                                                        <span className="sr-only">
                                                            Pakbon verwijderen
                                                        </span>
                                                    </button>
                                                ) : null}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        ) : null}
                    </div>
                )}
            </div>
        </div>
    );
}
