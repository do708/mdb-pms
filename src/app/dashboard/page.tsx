"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { canAccessOffice } from "@/lib/auth/checkRole";
import MagazijnDashboard from "./MagazijnDashboard";
import OfficeMeldingenPanel from "@/components/layout/OfficeMeldingenPanel";
import { getStatus } from "@/constants/workorderStatus";
import { FORM_DEFINITIONS } from "@/constants/formDefinitions";
import {
    buildVerlofTitle,
    verlofSubtitle,
} from "@/lib/forms/formDisplay";
import AanvraagSpecificatiesOverzicht from "@/components/aanvraag/AanvraagSpecificatiesOverzicht";
import Link from "next/link";
import {
    PageShell,
    SpecListRow,
    SpecPageCard,
    SpecPanel,
    SpecStat,
} from "@/components/ui/SpecLayout";

function DashboardStatLink({
    href,
    title,
    label,
    value,
    className = "",
}: {
    href: string;
    title: string;
    label: string;
    value: ReactNode;
    className?: string;
}) {
    return (
        <Link
            href={href}
            className="
                block h-full rounded-xl
                cursor-pointer
                focus-visible:outline-none focus-visible:ring-2
                focus-visible:ring-[#0066FF]/40
            "
            title={title}
        >
            <SpecStat
                label={label}
                value={value}
                className={`
                    transition h-full
                    hover:border-[#0066FF]/40 hover:bg-sky-50/60
                    ${className}
                `.trim()}
            />
        </Link>
    );
}

interface OpenAanvraag {
    id: string;
    locatie: string | null;
    straat: string | null;
    huisnummer: string | null;
    postcode: string | null;
    plaats: string | null;
    schermen: string | null;
    beugel: string | null;
    stroom: string | null;
    internet: string | null;
    opmerkingen: string | null;
    aanvragerNaam: string | null;
    specificaties: unknown;
    bijlagen: unknown;
    createdAt: string;
    customer: { name: string };
}

// Sectie op het dashboard met binnengekomen aanvragen van opdrachtgevers.
function AanvragenSectie() {
    const [aanvragen, setAanvragen] = useState<OpenAanvraag[]>([]);
    const [laden, setLaden] = useState(true);
    const [bezigId, setBezigId] = useState("");
    const [open, setOpen] = useState<string>("");

    async function laad() {
        try {
            const res = await fetch("/api/aanvragen");
            if (res.ok) {
                const data = await res.json();
                setAanvragen(data.aanvragen || []);
            }
        } catch {
            // stil
        }
        setLaden(false);
    }

    useEffect(() => {
        laad();
    }, []);

    async function behandel(id: string) {
        setBezigId(id);

        try {
            const res = await fetch(`/api/aanvragen/${id}/behandelen`, {
                method: "POST",
            });

            const data = await res.json();

            if (res.ok && data.workorderId) {
                // Naar de klaarzet/bewerk-pagina om te controleren, plannen en
                // de afspraak te versturen.
                window.location.href = `/workorders/${data.workorderId}/edit`;
            } else {
                setBezigId("");
                laad();
            }
        } catch {
            setBezigId("");
        }
    }

    if (laden || aanvragen.length === 0) {
        return null;
    }

    return (
        <SpecPageCard id="open-aanvragen">
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-sm text-gray-800">
                    Openstaande aanvragen
                </h2>
                <span className="text-xs font-medium bg-amber-100 text-amber-800 rounded-full px-2 py-0.5">
                    {aanvragen.length}
                </span>
            </div>

            <div className="space-y-2">
                {aanvragen.map((a) => {
                    const adres = [
                        [a.straat, a.huisnummer].filter(Boolean).join(" "),
                        [a.postcode, a.plaats].filter(Boolean).join(" "),
                    ]
                        .filter(Boolean)
                        .join(", ");

                    const isOpen = open === a.id;
                    const aantalBijlagen = Array.isArray(a.bijlagen)
                        ? a.bijlagen.length
                        : 0;

                    return (
                        <SpecListRow key={a.id} className="space-y-3">
                            <div className="flex items-start justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setOpen(isOpen ? "" : a.id)
                                    }
                                    className="text-left flex-1 min-w-0"
                                >
                                    <p className="font-semibold text-sm text-gray-900">
                                        {a.customer.name}
                                        {a.locatie ? ` · ${a.locatie}` : ""}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        {adres || "Geen adres opgegeven"}
                                        {aantalBijlagen > 0
                                            ? ` · ${aantalBijlagen} bijlage${aantalBijlagen === 1 ? "" : "n"}`
                                            : ""}
                                    </p>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => behandel(a.id)}
                                    disabled={bezigId === a.id}
                                    className="
                                        bg-[#d6007e] text-white
                                        rounded-lg px-3 py-2
                                        text-sm font-semibold
                                        whitespace-nowrap
                                        disabled:opacity-50
                                    "
                                >
                                    {bezigId === a.id
                                        ? "Bezig..."
                                        : "In behandeling nemen"}
                                </button>
                            </div>

                            {isOpen && (
                                <div className="pt-3 border-t border-gray-100">
                                    <AanvraagSpecificatiesOverzicht
                                        snapshot={{
                                            specificaties: a.specificaties,
                                            aanvragerNaam: a.aanvragerNaam,
                                            opmerkingen: a.opmerkingen,
                                            schermen: a.schermen,
                                            beugel: a.beugel,
                                            stroom: a.stroom,
                                            internet: a.internet,
                                        }}
                                        locatie={{
                                            locatie: a.locatie,
                                            straat: a.straat,
                                            huisnummer: a.huisnummer,
                                            postcode: a.postcode,
                                            plaats: a.plaats,
                                            opdrachtgever: a.customer.name,
                                        }}
                                        bijlagen={
                                            Array.isArray(a.bijlagen)
                                                ? (a.bijlagen as {
                                                      url?: string;
                                                      name?: string;
                                                  }[])
                                                : null
                                        }
                                    />
                                </div>
                            )}
                        </SpecListRow>
                    );
                })}
            </div>
        </SpecPageCard>
    );
}

function formIcon(type: string): string {
    return FORM_DEFINITIONS.find((d) => d.type === type)?.icon ?? "📝";
}

function formTypeLabel(type: string): string {
    const map: Record<string, string> = {
        verlof: "Verlof",
        declaratie: "Bon declareren",
        werkplekinspectie: "Werkplekinspectie",
    };

    return (
        map[type] ??
        (FORM_DEFINITIONS.find((d) => d.type === type)?.label ?? type)
    );
}

function nlDate(value: unknown): string {
    if (!value || typeof value !== "string") {
        return "";
    }

    const d = new Date(value);

    if (isNaN(d.getTime())) {
        return "";
    }

    return d.toLocaleDateString("nl-NL");
}

// Korte samenvatting per formulier
function formSummary(form: {
    type: string;
    data?: {
        typeVerlof?: string;
        eersteDag?: string;
        laatsteDag?: string;
        datum?: string;
    };
}): string {
    if (form.type === "verlof") {
        return verlofSubtitle(form.data) || "Verlof";
    }

    if (form.type === "declaratie") {
        const datum = nlDate(form.data?.datum);

        return datum ? `Bon declareren · ${datum}` : "Bon declareren";
    }

    return formTypeLabel(form.type);
}

interface DashboardData {
    counters: {
        ingepland: number;
        uitgevoerd: number;
        teLaat: number;
        openForms: number;
        openAanvragen?: number;
        materiaal?: number;
        nietGereed?: number;
        projectUrenVergeten?: number;
    };
    nietGereed?: Array<{
        id: string;
        title: string;
        message: string | null;
        workorderId: string | null;
        createdAt: string;
    }>;
    vergetenProjectUren?: Array<{
        id: string;
        projectId: string;
        projectNumber: string;
        projectName: string;
        customerName: string | null;
        userName: string;
        dateIso: string;
    }>;
    teLaat: Array<{
        id: string;
        number: string;
        title: string;
        plannedDate: string | null;
        customer?: { name: string } | null;
        project?: { customer?: { name: string } | null } | null;
        assignedUser?: { name: string | null } | null;
    }>;
    materiaalWaarschuwing: Array<{
        id: string;
        number: string;
        title: string;
        plannedDate?: string | null;
        customer?: string | null;
        engineer?: string | null;
    }>;
    openFormsList?: Array<{
        id: string;
        type: string;
        title: string;
        status: string;
        createdAt: string;
        user?: { name: string | null } | null;
        data?: {
            typeVerlof?: string;
            eersteDag?: string;
            laatsteDag?: string;
            datum?: string;
        };
    }>;
    uitgevoerdLijst: Array<{
        id: string;
        number: string;
        title: string;
        status: string;
        sentAt?: string | null;
        workDate?: string | null;
        customer?: { name: string } | null;
        project?: { customer?: { name: string } | null } | null;
        assignedUser?: { name: string | null } | null;
    }>;
    recentForms: Array<{
        id: string;
        type: string;
        status: string;
        user?: { name: string | null } | null;
        data?: {
            typeVerlof?: string;
            eersteDag?: string;
            laatsteDag?: string;
            datum?: string;
        };
    }>;
}

export default function DashboardPage() {
    const [data, setData] = useState<DashboardData | null>(null);
    const [loadError, setLoadError] = useState("");
    const [loading, setLoading] = useState(true);
    const { data: session, status } = useSession();
    const userRole = session?.user?.role ?? "";

    useEffect(() => {
        if (userRole === "magazijn") {
            setLoading(false);
            return;
        }

        async function load() {
            setLoadError("");
            try {
                const response = await fetch("/api/dashboard");
                const result = await response.json().catch(() => null);
                if (!response.ok || result?.error || !result?.counters) {
                    setData(null);
                    const detail =
                        result &&
                        typeof result === "object" &&
                        typeof result.error === "string"
                            ? result.error
                            : "Dashboardgegevens konden niet worden geladen.";
                    const code =
                        result &&
                        typeof result === "object" &&
                        typeof result.code === "string"
                            ? ` (${result.code})`
                            : "";
                    setLoadError(`${detail}${code}`);
                } else {
                    setData(result);
                }
            } catch {
                setData(null);
                setLoadError("Dashboardgegevens konden niet worden geladen.");
            } finally {
                setLoading(false);
            }
        }

        if (status !== "loading") {
            load();
        }
    }, [status, userRole]);

    if (userRole === "magazijn") {
        return <MagazijnDashboard />;
    }

    if (loading || status === "loading") {
        return (
            <PageShell>
                <p className="text-sm text-gray-500">Dashboard laden...</p>
            </PageShell>
        );
    }

    if (!canAccessOffice(userRole)) {
        return (
            <PageShell>
                <p className="text-sm text-gray-500">Geen toegang</p>
            </PageShell>
        );
    }

    if (!data?.counters) {
        return (
            <PageShell>
                <p className="text-sm text-red-600">
                    {loadError ||
                        "Dashboardgegevens konden niet worden geladen."}
                </p>
                <p className="text-sm text-gray-500 mt-2">
                    Vernieuw de pagina. Blijft dit zo:{" "}
                    <code className="text-xs">
                        vercel env pull .env.local --environment=production
                    </code>{" "}
                    en daarna{" "}
                    <code className="text-xs">npm run db:migrate</code> (zie
                    docs/vercel-database-env.md).
                </p>
            </PageShell>
        );
    }

    const teLaatCount = data?.counters.teLaat ?? 0;
    const openFormsCount = data?.counters.openForms ?? 0;
    const openAanvragenCount = data?.counters.openAanvragen ?? 0;
    const materiaalCount = data?.counters.materiaal ?? 0;
    const nietGereed = data?.nietGereed ?? [];

    async function markeerNietGereedGelezen(id: string) {
        setData((prev) => {
            if (!prev) return prev;
            const next = (prev.nietGereed ?? []).filter((n) => n.id !== id);
            return {
                ...prev,
                nietGereed: next,
                counters: {
                    ...prev.counters,
                    nietGereed: next.length,
                },
            };
        });

        try {
            await fetch("/api/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id }),
            });
        } catch {
            // lokale lijst is al bijgewerkt
        }
    }

    return (
        <PageShell>
            <AanvragenSectie />

            <OfficeMeldingenPanel />

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6 gap-3 items-stretch">
                <DashboardStatLink
                    href="/dashboard#open-aanvragen"
                    title="Openstaande aanvragen bekijken"
                    label="Open aanvragen"
                    value={
                        openAanvragenCount > 0 ? (
                            <span className="text-amber-700">
                                {openAanvragenCount}
                            </span>
                        ) : (
                            openAanvragenCount
                        )
                    }
                />
                <DashboardStatLink
                    href="/workorders?status=ingepland"
                    title="Opdrachten met status ingepland"
                    label="Ingepland"
                    value={data?.counters.ingepland ?? 0}
                />
                <DashboardStatLink
                    href="/dashboard/materiaal-controle"
                    title="Materiaal controleren"
                    label="Materiaal klaarzetten"
                    value={
                        materiaalCount > 0 ? (
                            <span className="text-orange-700">
                                {materiaalCount}
                            </span>
                        ) : (
                            materiaalCount
                        )
                    }
                />
                <DashboardStatLink
                    href="/workorders?filter=teLaat"
                    title="Opdrachten te laat invullen"
                    label="Te laat invullen"
                    value={
                        teLaatCount > 0 ? (
                            <span className="text-red-600">{teLaatCount}</span>
                        ) : (
                            teLaatCount
                        )
                    }
                />
                <DashboardStatLink
                    href="/workorders?status=uitgevoerd"
                    title="Opdrachten met status uitgevoerd"
                    label="Uitgevoerd"
                    value={data?.counters.uitgevoerd ?? 0}
                />
                <div
                    className="
                        col-span-2 md:col-span-1 h-full
                        mt-1 md:mt-0
                        xl:mt-0 xl:ml-3 xl:pl-3
                        xl:border-l xl:border-gray-200
                    "
                >
                    <DashboardStatLink
                        href="/forms?status=ingediend"
                        title="Formulieren te behandelen"
                        label="Formulieren te behandelen"
                        value={
                            openFormsCount > 0 ? (
                                <span className="text-sky-700">
                                    {openFormsCount}
                                </span>
                            ) : (
                                openFormsCount
                            )
                        }
                    />
                </div>
            </div>

            {nietGereed.length > 0 && (
                <SpecPanel
                    title={`Werkzaamheden niet gereed (${nietGereed.length})`}
                    hint="Monteur heeft de werkbon afgerond, maar de klus is niet gereed. Opnieuw inplannen en eventueel materiaal bestellen."
                    tone="amber"
                >
                    <div className="space-y-2">
                        {nietGereed.map((melding) => (
                            <SpecListRow
                                key={melding.id}
                                className="
                                    flex justify-between items-center gap-3
                                "
                            >
                                <a
                                    href={
                                        melding.workorderId
                                            ? `/workorders/${melding.workorderId}`
                                            : "/dashboard"
                                    }
                                    className="min-w-0 flex-1 hover:bg-gray-50 rounded-lg -m-1 p-1"
                                >
                                    <p className="font-semibold text-sm text-gray-900 truncate">
                                        {melding.title}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                                        {melding.message ?? "Opnieuw inplannen"}
                                    </p>
                                </a>
                                <button
                                    type="button"
                                    onClick={() =>
                                        void markeerNietGereedGelezen(
                                            melding.id
                                        )
                                    }
                                    className="
                                        text-xs font-medium text-amber-800
                                        shrink-0 px-2 py-1 rounded-lg
                                        hover:bg-amber-100
                                    "
                                >
                                    Gelezen
                                </button>
                            </SpecListRow>
                        ))}
                    </div>
                </SpecPanel>
            )}

            {(data?.materiaalWaarschuwing?.length ?? 0) > 0 && (
                <SpecPanel
                    title={`Materiaal klaarzetten (${data?.materiaalWaarschuwing?.length})`}
                    hint="Opdrachten waarvan het materiaal nog klaargezet moet worden, van 3 dagen van tevoren tot de plandag zelf. Zelfde meldingen als in de alarmbel."
                    tone="amber"
                >
                    <div className="space-y-2">
                        {data?.materiaalWaarschuwing?.map((workorder) => (
                            <a
                                key={workorder.id}
                                href={`/workorders/${workorder.id}/edit`}
                            >
                                <SpecListRow
                                    className="
                                        flex justify-between items-center gap-3
                                        hover:bg-gray-50
                                    "
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-sm text-gray-900 truncate">
                                            {workorder.number} —{" "}
                                            {workorder.title}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                                            {workorder.customer ?? "—"}
                                            {workorder.engineer
                                                ? ` · ${workorder.engineer}`
                                                : ""}
                                            {workorder.plannedDate
                                                ? ` · gepland ${nlDate(workorder.plannedDate)}`
                                                : ""}
                                        </p>
                                    </div>
                                    <span className="text-xs font-medium text-amber-800 shrink-0">
                                        Materiaal klaarzetten →
                                    </span>
                                </SpecListRow>
                            </a>
                        ))}
                    </div>
                </SpecPanel>
            )}

            {(data?.vergetenProjectUren?.length ?? 0) > 0 && (
                <SpecPanel
                    title={`Projecturen niet geboekt (${data?.vergetenProjectUren?.length})`}
                    hint="Monteur stond op de planning voor dit project, maar heeft die dag geen uren geboekt."
                    tone="amber"
                >
                    <div className="space-y-2">
                        {data?.vergetenProjectUren?.map((row) => (
                            <a
                                key={row.id}
                                href={`/projects/${row.projectId}`}
                            >
                                <SpecListRow
                                    className="
                                        flex justify-between items-center gap-3
                                        hover:bg-gray-50
                                    "
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-sm text-gray-900 truncate">
                                            {row.userName} — uren vergeten
                                        </p>
                                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                                            {row.projectNumber} ·{" "}
                                            {row.projectName}
                                            {row.customerName
                                                ? ` · ${row.customerName}`
                                                : ""}
                                        </p>
                                    </div>
                                    <span className="text-xs text-amber-800 font-medium shrink-0">
                                        {new Date(
                                            `${row.dateIso}T12:00:00`
                                        ).toLocaleDateString("nl-NL")}
                                    </span>
                                </SpecListRow>
                            </a>
                        ))}
                    </div>
                </SpecPanel>
            )}

            {(data?.teLaat?.length ?? 0) > 0 && (
                <SpecPanel
                    title={`Te laat invullen — datum verstreken (${data?.teLaat?.length})`}
                    hint="Geplande datum is voorbij; monteur heeft de opdracht nog niet ingevuld."
                    tone="amber"
                >
                    <div className="space-y-2">
                        {data?.teLaat?.map((workorder) => (
                            <a
                                key={workorder.id}
                                href={`/workorders/${workorder.id}`}
                            >
                                <SpecListRow
                                    className="
                                        flex justify-between items-center gap-3
                                        hover:bg-gray-50
                                    "
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-sm text-gray-900 truncate">
                                            {workorder.number} —{" "}
                                            {workorder.title}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                                            {workorder.customer?.name ??
                                                workorder.project?.customer
                                                    ?.name ??
                                                "—"}
                                            {" · "}
                                            {workorder.assignedUser?.name ??
                                                "Geen monteur"}
                                        </p>
                                    </div>
                                    <span className="text-xs text-amber-800 font-medium shrink-0">
                                        Gepland:{" "}
                                        {workorder.plannedDate
                                            ? new Date(
                                                  workorder.plannedDate
                                              ).toLocaleDateString("nl-NL")
                                            : "—"}
                                    </span>
                                </SpecListRow>
                            </a>
                        ))}
                    </div>
                </SpecPanel>
            )}

            {(data?.openFormsList?.length ?? 0) > 0 && (
                <SpecPanel
                    title={`Ingediende formulieren (${data?.openFormsList?.length})`}
                    hint="Formulieren met status ingediend die nog behandeld moeten worden."
                    tone="indigo"
                >
                    <div className="space-y-2">
                        {data?.openFormsList?.map((form) => (
                            <a key={form.id} href={`/forms/${form.id}`}>
                                <SpecListRow
                                    className="
                                        flex justify-between items-center gap-3
                                        hover:bg-gray-50
                                    "
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-sm text-gray-900 truncate">
                                            {form.type === "verlof" ? (
                                                <>
                                                    {formIcon(form.type)}{" "}
                                                    {buildVerlofTitle(
                                                        form.data,
                                                        form.user?.name
                                                    )}
                                                </>
                                            ) : (
                                                form.title
                                            )}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                                            {form.type === "verlof"
                                                ? formSummary(form)
                                                : (
                                                    <>
                                                        {form.user?.name ?? "Onbekend"}
                                                        {" · "}
                                                        {formSummary(form)}
                                                        {" · "}
                                                        {new Date(
                                                            form.createdAt
                                                        ).toLocaleDateString("nl-NL")}
                                                    </>
                                                )}
                                        </p>
                                    </div>
                                    <span className="text-xs font-medium text-indigo-700 shrink-0">
                                        Behandelen →
                                    </span>
                                </SpecListRow>
                            </a>
                        ))}
                    </div>
                </SpecPanel>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <SpecPageCard>
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-semibold text-sm text-gray-800">
                            Overzicht uitgevoerd
                        </h2>
                        {(data?.uitgevoerdLijst?.length ?? 0) > 0 ? (
                            <a
                                href="/workorders?status=uitgevoerd"
                                className="text-xs text-[#0066FF] hover:underline shrink-0"
                            >
                                Alle ({data?.counters.uitgevoerd ?? 0})
                            </a>
                        ) : null}
                    </div>

                    <div className="space-y-2">
                        {(data?.uitgevoerdLijst?.length ?? 0) === 0 ? (
                            <p className="text-sm text-gray-500">
                                Nog geen uitgevoerde opdrachten.
                            </p>
                        ) : (
                            data?.uitgevoerdLijst.map((workorder) => (
                                <a
                                    key={workorder.id}
                                    href={`/workorders/${workorder.id}`}
                                >
                                    <SpecListRow
                                        className="
                                            flex justify-between items-center gap-3
                                            hover:bg-gray-50
                                        "
                                    >
                                        <div className="min-w-0">
                                            <p className="font-medium text-sm text-gray-900 truncate">
                                                {workorder.number} —{" "}
                                                {workorder.title}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-0.5 truncate">
                                                {workorder.customer?.name ??
                                                    workorder.project?.customer
                                                        ?.name ??
                                                    "—"}
                                                {" · "}
                                                {workorder.assignedUser?.name ??
                                                    "Geen monteur"}
                                            </p>
                                        </div>
                                        <span
                                            className={`
                                                shrink-0 px-2 py-0.5
                                                rounded-full text-xs
                                                ${getStatus(workorder.status).badge}
                                            `}
                                        >
                                            {workorder.sentAt || workorder.workDate
                                                ? new Date(
                                                      workorder.sentAt
                                                      ?? workorder.workDate
                                                      ?? ""
                                                  ).toLocaleDateString("nl-NL")
                                                : getStatus(workorder.status).label}
                                        </span>
                                    </SpecListRow>
                                </a>
                            ))
                        )}
                    </div>
                </SpecPageCard>

                <SpecPageCard>
                    <h2 className="font-semibold text-sm text-gray-800">
                        Laatste formulieren
                    </h2>

                    <div className="space-y-2">
                        {(data?.recentForms?.length ?? 0) === 0 ? (
                            <p className="text-sm text-gray-500">
                                Nog geen formulieren.
                            </p>
                        ) : (
                            data?.recentForms?.map((form) => (
                                <a
                                    key={form.id}
                                    href={`/forms/${form.id}`}
                                >
                                    <SpecListRow
                                        className="
                                            flex justify-between items-center gap-3
                                            hover:bg-gray-50
                                        "
                                    >
                                        <div className="min-w-0">
                                            <p className="font-medium text-sm text-gray-900 truncate">
                                                {form.type === "verlof" ? (
                                                    <>
                                                        {formIcon(form.type)}{" "}
                                                        {buildVerlofTitle(
                                                            form.data,
                                                            form.user?.name
                                                        )}
                                                    </>
                                                ) : (
                                                    <>
                                                        {formIcon(form.type)}{" "}
                                                        {form.user?.name ?? "Onbekend"}
                                                    </>
                                                )}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-0.5 truncate">
                                                {formSummary(form)}
                                            </p>
                                        </div>
                                        <span className="shrink-0 px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-700">
                                            {form.status}
                                        </span>
                                    </SpecListRow>
                                </a>
                            ))
                        )}
                    </div>
                </SpecPageCard>
            </div>
        </PageShell>
    );
}
