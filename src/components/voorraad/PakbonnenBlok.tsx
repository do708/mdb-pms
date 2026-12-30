"use client";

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
}: {
    pakbonnen: VoorraadPakbonDto[];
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
                {pakbonnen.map((pakbon) => (
                    <li key={pakbon.id}>
                        <a
                            href={pakbon.viewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-sky-700 hover:underline"
                        >
                            {pakbon.originalName || pakbon.filename || "Pakbon"}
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
                    </li>
                ))}
            </ul>
        </div>
    );
}
