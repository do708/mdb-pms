"use client";

import { Trash2 } from "lucide-react";

export type VoorraadPakbonDto = {
    id: string;
    originalName: string | null;
    filename: string | null;
    createdAt: string;
    viewUrl: string;
    project?: string;
};

function nlDate(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export default function PakbonnenBlok({
    pakbonnen,
    canDelete = false,
    busy = false,
    onDelete,
}: {
    pakbonnen: VoorraadPakbonDto[];
    canDelete?: boolean;
    busy?: boolean;
    onDelete?: (pakbonId: string) => Promise<void>;
}) {
    if (pakbonnen.length === 0) {
        return null;
    }

    return (
        <div className="rounded-xl border border-slate-200 bg-white p-3 print:hidden">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pakbonnen
            </p>
            <ul className="space-y-1">
                {pakbonnen.map((pakbon) => {
                    const naam =
                        pakbon.originalName || pakbon.filename || "Pakbon";
                    return (
                        <li
                            key={pakbon.id}
                            className="flex items-center justify-between gap-2"
                        >
                            <div className="min-w-0">
                                <a
                                    href={pakbon.viewUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-medium text-sky-700 hover:underline"
                                >
                                    {naam}
                                </a>
                                {pakbon.createdAt ? (
                                    <span className="ml-2 text-xs text-slate-400">
                                        {nlDate(pakbon.createdAt)}
                                    </span>
                                ) : null}
                                {pakbon.project ? (
                                    <span className="ml-2 text-xs text-slate-500">
                                        · {pakbon.project}
                                    </span>
                                ) : null}
                            </div>
                            {canDelete && onDelete ? (
                                <button
                                    type="button"
                                    title="Pakbon verwijderen"
                                    disabled={busy}
                                    onClick={() => {
                                        if (
                                            !window.confirm(
                                                `Pakbon ${naam} verwijderen? Het bestand wordt ook van de NAS gehaald.`
                                            )
                                        ) {
                                            return;
                                        }
                                        void onDelete(pakbon.id);
                                    }}
                                    className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                >
                                    <Trash2 className="h-4 w-4" aria-hidden />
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
    );
}
