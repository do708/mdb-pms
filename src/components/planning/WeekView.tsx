"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import Link from "next/link";

import { PlanningStatusIcon } from "./PlanningStatusIcon";
import {
    buildDayMarksLookup,
    marksOn,
    vacationChipClass,
    vacationToneClass,
    yearsAround,
} from "@/lib/calendarMarks";
import {
    STAFF_KIND_LABELS,
    compareStaffForPlanning,
    isStagiaireOffDay,
    parseStaffKind,
    type StaffKind,
} from "@/constants/staffKind";
import {
    formatAmsterdamDateIso,
    formatAmsterdamHHmm,
    getAmsterdamParts,
} from "@/lib/datetime/amsterdam";
import { jobCrewLine } from "@/lib/planning/jobCrew";
import {
    projectEventCardFields,
    projectEventCrewLine,
} from "@/lib/planning/projectEventCard";
import { verlofPlanningLabel } from "@/lib/forms/formDisplay";
import {
    isFullDayLeave,
    leaveBlocksHour,
    parseLeaveDagdeel,
} from "@/lib/reports/vacation";

// ISO 8601 weeknummer (weken beginnen op maandag)
function isoWeek(date: Date) {
    const d = new Date(
        Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
    );

    const day = d.getUTCDay() || 7;

    d.setUTCDate(d.getUTCDate() + 4 - day);

    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));

    return Math.ceil(
        ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
    );
}

function monteurNameLines(name: string | null | undefined): {
    voornaam: string;
    achternaam: string | null;
} {
    const parts = (name || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
        return { voornaam: "Monteur", achternaam: null };
    }
    if (parts.length === 1) {
        return { voornaam: parts[0], achternaam: null };
    }
    return {
        voornaam: parts[0],
        achternaam: parts.slice(1).join(" "),
    };
}

interface WeekNavigation {
    rangeLabel: string;
    onPrevious: () => void;
    onNext: () => void;
    onToday: () => void;
}

function WeekNavBar({
    navigation,
    position,
}: {
    navigation: WeekNavigation;
    position: "top" | "bottom";
}) {
    return (
        <div
            className={`flex items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-slate-50/80 ${
                position === "top"
                    ? "border-b border-slate-100"
                    : "border-t border-slate-100"
            }`}
        >
            <button
                type="button"
                onClick={navigation.onPrevious}
                className="
                    inline-flex items-center gap-1
                    rounded-lg border border-slate-200 bg-white
                    px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700
                    hover:bg-slate-50 transition shrink-0
                "
            >
                ← Vorige
            </button>

            <span
                className="
                    text-xs sm:text-sm font-semibold text-slate-800
                    tabular-nums leading-tight text-center min-w-0 truncate
                "
            >
                {navigation.rangeLabel}
            </span>

            <button
                type="button"
                onClick={navigation.onNext}
                className="
                    inline-flex items-center gap-1
                    rounded-lg border border-slate-200 bg-white
                    px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700
                    hover:bg-slate-50 transition shrink-0
                "
            >
                Volgende →
            </button>
        </div>
    );
}

interface WeekViewProps {
    items: any[];
    leave?: any[];
    /** Vrije agenda-items (geen werkbon) */
    events?: any[];
    // Alle monteurs (zodat ook lege monteurs een rij krijgen)
    engineers?: {
        id: string;
        name: string | null;
        staffKind?: string;
        stagiaireUntil?: string | Date | null;
        stagiaireDays?: unknown;
    }[];
    /**
     * Alleen kolommen uit `engineers`. Geen extra rijen uit assignedUser /
     * extraEngineers / agenda / verlof. Voor rol monteur: eigen planning.
     * Kantoor laat dit uit zodat inactieve login historisch zichtbaar blijft.
     */
    lockColumnsToEngineers?: boolean;
    // Eerste dag van het overzicht; standaard maandag van deze week
    weekStart?: Date;
    /** Aantal dagen in het overzicht (kantoor: 6 = ma–za). */
    dayCount?: number;
    /** Dag om te markeren/scrollen (sidebar mini-maand ?date=) */
    focusDateIso?: string | null;
    weekNavigation?: WeekNavigation;
    view?: "week" | "month";
    onViewChange?: (view: "week" | "month") => void;
    /** Sleep een klus naar een andere dag/tijd/monteur */
    onMovePlan?: (args: {
        workorderId: string;
        dateIso: string;
        hour: number;
        engineerId: string;
        /** Kolom waarvandaan gesleept (bij multi-monteur: alleen díe slot vervangen) */
        fromEngineerId?: string;
    }) => void;
    /** Sleep boven-/onderkant van een klus om duur te wijzigen */
    onResizePlan?: (args: {
        workorderId: string;
        beginHour: number;
        endHour: number;
    }) => void;
    /** Sleep boven-/onderkant van een agenda-item om duur te wijzigen */
    onResizeAgenda?: (args: {
        eventId: string;
        beginHour: number;
        endHour: number;
    }) => void;
    /** Sleep een agenda-item naar een andere dag/tijd/monteur (null = Algemeen) */
    onMoveAgenda?: (args: {
        eventId: string;
        dateIso: string;
        hour?: number;
        engineerId: string | null;
    }) => void;
    /** Pending klus om in te plannen (banner + klik op slot) */
    pendingSchedule?: { workorderId: string; label: string } | null;
    onSchedulePending?: (args: {
        dateIso: string;
        /** Indien gezet (klik op tijdlijn): starttijd. Anders starttijd uit het voorstel. */
        hour?: number;
        engineerId: string;
    }) => void;
    /** Statusiconen (klok/mail/vink/€) — alleen voor kantoor/admin. */
    showStatusIcons?: boolean;
    /** Klik op leeg dag/tijd-vak → agenda-dialoog (office) */
    onCreateAgenda?: (args: {
        dateIso: string;
        hour?: number;
        engineerId?: string | null;
        x?: number;
        y?: number;
    }) => void;
    /** Enkele klik op opdracht/agenda → actiemenu (open/wijzig/verwijder) */
    onActivityMenu?: (args: {
        target:
            | { kind: "agenda"; event: any }
            | { kind: "workorder"; workorder: any }
            | { kind: "sick"; leave: any; dateIso?: string };
        x: number;
        y: number;
    }) => void;
    /** Sleep of resize bezig — parent kan polling pauzeren */
    onBusyChange?: (busy: boolean) => void;
    /** IDs van opdrachten in een planningsconflict */
    conflictWorkorderIds?: string[];
    /** IDs van agenda-items in een planningsconflict */
    conflictEventIds?: string[];
    /** Alleen kijken: geen sleep, geen nieuwe opdracht-links. */
    readOnly?: boolean;
}

const DAG_START_UUR = 7;
const DAG_EIND_UUR = 20;
const VERLOF_MIDDAG_UUR = 12;
const PX_PER_UUR = 26;
const DAG_PADDING_TOP = 10;

function toIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

/** Voorkom dat het OS-sleepbeeld de drop-preview bedekt. */
function hideNativeDragGhost(e: DragEvent) {
    const ghost = document.createElement("div");
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.cssText =
        "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 0, 0);
    window.setTimeout(() => ghost.remove(), 0);
}

export default function WeekView({
    items,
    leave = [],
    events = [],
    engineers = [],
    lockColumnsToEngineers = false,
    weekStart,
    dayCount = 6,
    focusDateIso = null,
    weekNavigation,
    view = "week",
    onViewChange,
    onMovePlan,
    onResizePlan,
    onResizeAgenda,
    onMoveAgenda,
    pendingSchedule = null,
    onSchedulePending,
    showStatusIcons = true,
    onCreateAgenda,
    onActivityMenu,
    onBusyChange,
    conflictWorkorderIds = [],
    conflictEventIds = [],
    readOnly = false,
}: WeekViewProps) {
    const conflictWoSet = new Set(conflictWorkorderIds);
    const conflictEvSet = new Set(conflictEventIds);
    const [dragPreview, setDragPreview] = useState<{
        cellKey: string;
        hour: number;
        durationHours: number;
    } | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [dragItem, setDragItem] = useState<{
        kind: "workorder" | "agenda";
        id: string;
        durationHours: number;
        color: string;
        title: string;
        subtitle?: string | null;
    } | null>(null);
    const dragMetaRef = useRef<{
        durationHours: number;
    } | null>(null);
    const [resizeOverride, setResizeOverride] = useState<{
        kind: "workorder" | "agenda";
        id: string;
        beginUur: number;
        eindUur: number;
    } | null>(null);
    const resizeOverrideRef = useRef(resizeOverride);
    resizeOverrideRef.current = resizeOverride;
    const resizingRef = useRef<{
        kind: "workorder" | "agenda";
        id: string;
        edge: "start" | "end";
        cellKey: string;
        beginUur: number;
        eindUur: number;
    } | null>(null);
    /** Na resize: blokkeer nagekomen click die dialoog/navigatie opent */
    const suppressClickUntilRef = useRef(0);
    const headerScrollRef = useRef<HTMLDivElement>(null);
    const bodyScrollRef = useRef<HTMLDivElement>(null);
    const syncingScroll = useRef(false);

    useEffect(() => {
        onBusyChange?.(isDragging || !!resizeOverride);
    }, [isDragging, resizeOverride, onBusyChange]);

    const [nu, setNu] = useState(() => new Date());
    useEffect(() => {
        const tick = window.setInterval(() => setNu(new Date()), 30_000);
        return () => window.clearInterval(tick);
    }, []);

    function syncHorizontalScroll(source: "header" | "body") {
        if (syncingScroll.current) return;
        const from =
            source === "header"
                ? headerScrollRef.current
                : bodyScrollRef.current;
        const to =
            source === "header"
                ? bodyScrollRef.current
                : headerScrollRef.current;
        if (!from || !to) return;
        syncingScroll.current = true;
        to.scrollLeft = from.scrollLeft;
        syncingScroll.current = false;
    }

    useEffect(() => {
        function clearPreview() {
            setDragPreview(null);
            setIsDragging(false);
            setDragItem(null);
            dragMetaRef.current = null;
        }
        window.addEventListener("dragend", clearPreview);
        return () => window.removeEventListener("dragend", clearPreview);
    }, []);

    useEffect(() => {
        function onPointerMove(e: PointerEvent) {
            const active = resizingRef.current;
            if (!active) return;
            const cell = document.querySelector(
                `[data-planning-cell="${active.cellKey}"]`
            );
            if (!(cell instanceof HTMLElement)) return;
            const hour = hourFromClientY(e.clientY, cell);
            if (active.edge === "start") {
                const beginUur = Math.min(
                    hour,
                    active.eindUur - 0.25
                );
                setResizeOverride({
                    kind: active.kind,
                    id: active.id,
                    beginUur,
                    eindUur: active.eindUur,
                });
            } else {
                const eindUur = Math.max(
                    hour,
                    active.beginUur + 0.25
                );
                setResizeOverride({
                    kind: active.kind,
                    id: active.id,
                    beginUur: active.beginUur,
                    eindUur: Math.min(DAG_EIND_UUR, eindUur),
                });
            }
        }

        function onPointerUp() {
            const active = resizingRef.current;
            const override = resizeOverrideRef.current;
            resizingRef.current = null;
            if (active && override) {
                const changed =
                    override.beginUur !== active.beginUur ||
                    override.eindUur !== active.eindUur;
                if (changed) {
                    suppressClickUntilRef.current = Date.now() + 500;
                    const blockClick = (e: MouseEvent) => {
                        if (Date.now() < suppressClickUntilRef.current) {
                            e.preventDefault();
                            e.stopPropagation();
                        }
                    };
                    window.addEventListener("click", blockClick, true);
                    window.setTimeout(() => {
                        window.removeEventListener(
                            "click",
                            blockClick,
                            true
                        );
                    }, 500);

                    if (
                        active.kind === "workorder" &&
                        onResizePlan
                    ) {
                        onResizePlan({
                            workorderId: active.id,
                            beginHour: override.beginUur,
                            endHour: override.eindUur,
                        });
                    } else if (
                        active.kind === "agenda" &&
                        onResizeAgenda
                    ) {
                        onResizeAgenda({
                            eventId: active.id,
                            beginHour: override.beginUur,
                            endHour: override.eindUur,
                        });
                    }
                }
            }
            setResizeOverride(null);
            setIsDragging(false);
        }

        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        window.addEventListener("pointercancel", onPointerUp);
        return () => {
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            window.removeEventListener("pointercancel", onPointerUp);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [onResizePlan, onResizeAgenda]);

    useEffect(() => {
        function scrollToDay(iso: string, attempt = 0) {
            if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
            const el = document.querySelector(`[data-planning-day="${iso}"]`);
            if (el instanceof HTMLElement) {
                el.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                });
                return;
            }
            // Na weekwissel staat de rij soms nog niet in de DOM
            if (attempt < 20) {
                window.setTimeout(
                    () => scrollToDay(iso, attempt + 1),
                    50
                );
            }
        }

        function onFocusDay(e: Event) {
            const iso = (e as CustomEvent<string>).detail;
            scrollToDay(iso, 0);
        }

        window.addEventListener("planning-focus-day", onFocusDay);

        if (focusDateIso) {
            const t = window.setTimeout(
                () => scrollToDay(focusDateIso, 0),
                50
            );
            return () => {
                window.clearTimeout(t);
                window.removeEventListener("planning-focus-day", onFocusDay);
            };
        }

        return () => {
            window.removeEventListener("planning-focus-day", onFocusDay);
        };
    }, [focusDateIso, weekStart]);

    const today = nu;
    const todayIso = formatAmsterdamDateIso(today);
    const nuDelen = getAmsterdamParts(nu);
    const nuUur = nuDelen.hour + nuDelen.minute / 60;
    const nuLabel = formatAmsterdamHHmm(nu);

    const startOfWeek = weekStart
        ? new Date(weekStart)
        : (() => {
            const d = new Date(today);
              d.setDate(today.getDate() - today.getDay() + 1);
            return d;
        })();

    const days = Array.from({ length: Math.max(1, dayCount) }, (_, index) => {
            const date = new Date(startOfWeek);
        date.setDate(startOfWeek.getDate() + index);
            return date;
    });

    function isoDate(d: Date): string {
        return toIsoDate(d);
    }

    const dayMarksLookup = useMemo(
        () => buildDayMarksLookup(yearsAround(days)),
        [isoDate(days[0]), isoDate(days[days.length - 1])]
    );

    // De dag loopt van 07:00 tot 20:00. Elk uur is PX_PER_UUR hoog.
    const DAG_HOOGTE =
        (DAG_EIND_UUR - DAG_START_UUR) * PX_PER_UUR + DAG_PADDING_TOP;

    const uurLijnen = Array.from(
        { length: DAG_EIND_UUR - DAG_START_UUR + 1 },
        (_, i) => DAG_START_UUR + i
    );

    const nuUurOpGrid = Math.min(
        DAG_EIND_UUR,
        Math.max(DAG_START_UUR, nuUur)
    );
    const nuLijnTop =
        (nuUurOpGrid - DAG_START_UUR) * PX_PER_UUR + DAG_PADDING_TOP;

    function heeftKloktijd(d: Date): boolean {
        return d.getHours() !== 0 || d.getMinutes() !== 0;
    }

    function uurVan(d: Date): number {
        const u = d.getHours() + d.getMinutes() / 60;
        return Math.min(DAG_EIND_UUR, Math.max(DAG_START_UUR, u));
    }

    function formatUurLabel(uur: number): string {
        const h = Math.floor(uur);
        const m = Math.round((uur - h) * 60);
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }

    /**
     * Meerdaagse klus: elke dag dezelfde dagelijkse van-/tot-tijd
     * (starttijd uit plannedDate, eindtijd uit plannedEndDate).
     * Zo begint dag 2 niet stiekem om 08:00.
     */
    function blokUren(
        item: any,
        day: Date
    ): { beginUur: number; eindUur: number } {
        const cellIso = isoDate(day);
        const start = item.plannedDate ? new Date(item.plannedDate) : null;
        const eind = item.plannedEndDate
            ? new Date(item.plannedEndDate)
            : null;

        if (!start) {
            return { beginUur: DAG_START_UUR, eindUur: DAG_EIND_UUR };
        }

        const startIso = isoDate(start);
        const endIso = eind ? isoDate(eind) : startIso;
        const meerdaags = startIso !== endIso;

        if (meerdaags) {
            const beginUur = heeftKloktijd(start)
                ? uurVan(start)
                : DAG_START_UUR;
            let eindUur =
                eind && heeftKloktijd(eind)
                    ? uurVan(eind)
                    : DAG_EIND_UUR;

            if (eindUur <= beginUur) {
                eindUur = Math.min(DAG_EIND_UUR, beginUur + 2);
            }

            return { beginUur, eindUur };
        }

        // Één dag
        const startIsDezeDag = startIso === cellIso;
        let beginUur = DAG_START_UUR;
        let eindUur = DAG_EIND_UUR;

        if (startIsDezeDag && heeftKloktijd(start)) {
            beginUur = uurVan(start);
        }

        if (eind && isoDate(eind) === cellIso && heeftKloktijd(eind)) {
            eindUur = uurVan(eind);
        } else if (startIsDezeDag && !eind && heeftKloktijd(start)) {
            eindUur = Math.min(DAG_EIND_UUR, uurVan(start) + 2);
        }

        if (eindUur <= beginUur) {
            eindUur = Math.min(DAG_EIND_UUR, beginUur + 1);
        }

        return { beginUur, eindUur };
    }

    function blokPositie(
        item: any,
        day: Date
    ): { top: number; height: number; beginUur: number; eindUur: number } {
        const { beginUur, eindUur } = blokUren(item, day);

        const top =
            (beginUur - DAG_START_UUR) * PX_PER_UUR + DAG_PADDING_TOP;

        const height = Math.max(40, (eindUur - beginUur) * PX_PER_UUR);

        return { top, height, beginUur, eindUur };
    }

    function hourFromClientY(
        clientY: number,
        cellEl: HTMLElement
    ): number {
        const rect = cellEl.getBoundingClientRect();
        const y = clientY - rect.top - DAG_PADDING_TOP;
        const raw = DAG_START_UUR + y / PX_PER_UUR;
        const snapped = Math.round(raw * 4) / 4;
        return Math.min(
            DAG_EIND_UUR - 0.25,
            Math.max(DAG_START_UUR, snapped)
        );
    }

    function verlofBezetHeleDag(verlof: { omvang?: string; dagdeel?: string } | null | undefined) {
        if (!verlof) {
            return false;
        }
        return isFullDayLeave(verlof.omvang, verlof.dagdeel);
    }

    function verlofBezetUur(
        verlof: { omvang?: string; dagdeel?: string } | null | undefined,
        hour: number
    ) {
        if (!verlof) {
            return false;
        }
        return leaveBlocksHour(verlof.omvang, verlof.dagdeel, hour);
    }

    function verlofBlokStijl(
        verlof: { omvang?: string; dagdeel?: string }
    ): { top: number; height: number } {
        const deel = parseLeaveDagdeel(verlof.dagdeel);
        if (isFullDayLeave(verlof.omvang, verlof.dagdeel) || !deel) {
            return { top: 4, height: DAG_HOOGTE - 8 };
        }
        const ochtendHoogte =
            (VERLOF_MIDDAG_UUR - DAG_START_UUR) * PX_PER_UUR;
        if (deel === "ochtend") {
            return { top: DAG_PADDING_TOP, height: ochtendHoogte };
        }
        return {
            top: DAG_PADDING_TOP + ochtendHoogte,
            height: (DAG_EIND_UUR - VERLOF_MIDDAG_UUR) * PX_PER_UUR,
        };
    }

    function leaveOn(userId: string, day: Date) {
        const iso = isoDate(day);

        return leave.find((l) => {
            if (l.userId !== userId) {
                return false;
            }

            const from = l.from;
            const to = l.to || l.from;

            return from <= iso && iso <= to;
        });
    }

    function itemsForUserDay(userId: string, day: Date) {
        return items.filter((item) => {
            const isPrimary = item.assignedUser?.id === userId;

            const isExtra =
                Array.isArray(item.extraEngineers) &&
                item.extraEngineers.some(
                    (e: any) => e.user?.id === userId
                );

            if (!isPrimary && !isExtra) {
                return false;
            }

            if (!item.plannedDate) {
                return false;
            }

            const cellIso = isoDate(day);
            const startIso = isoDate(new Date(item.plannedDate));
            const endIso = item.plannedEndDate
                ? isoDate(new Date(item.plannedEndDate))
                : startIso;

            return startIso <= cellIso && cellIso <= endIso;
        });
    }

    function weekJobCount(userId: string): number {
        return days.reduce(
            (sum, day) => sum + itemsForUserDay(userId, day).length,
            0
        );
    }

    const users = (() => {
        type PlannerUser = {
            id: string;
            name: string | null;
            staffKind?: string;
            stagiaireUntil?: string | Date | null;
            stagiaireDays?: unknown;
        };
        const byId = new Map<string, PlannerUser>();
        const add = (
            id: string | null | undefined,
            name?: string | null,
            staffKind?: string,
            stagiaireUntil?: string | Date | null,
            stagiaireDays?: unknown
        ) => {
            if (!id) return;
            const prev = byId.get(id);
            if (prev) {
                byId.set(id, {
                    ...prev,
                    name: prev.name || name || null,
                    staffKind: prev.staffKind || staffKind,
                    stagiaireUntil:
                        prev.stagiaireUntil ?? stagiaireUntil ?? null,
                    stagiaireDays:
                        prev.stagiaireDays ?? stagiaireDays,
                });
                return;
            }
            byId.set(id, {
                id,
                name: name ?? null,
                staffKind,
                stagiaireUntil: stagiaireUntil ?? null,
                stagiaireDays,
            });
        };

        for (const e of engineers) {
            add(
                e.id,
                e.name,
                e.staffKind,
                e.stagiaireUntil,
                e.stagiaireDays
            );
        }

        // Wie deze week nog een klus, agenda-item of verlof heeft, blijft
        // als kolom staan — ook zonder login (active=false).
        // Monteur: niet doen, anders verschijnt de collega op dezelfde werkbon.
        if (!lockColumnsToEngineers) {
            const weekStartIso = days.length ? isoDate(days[0]) : "";
            const weekEndIso = days.length
                ? isoDate(days[days.length - 1])
                : "";
            const overlapsWeek = (startIso: string, endIso: string) =>
                Boolean(
                    weekStartIso &&
                        weekEndIso &&
                        startIso <= weekEndIso &&
                        endIso >= weekStartIso
                );

            for (const item of items) {
                if (!item?.plannedDate) continue;
                const startIso = isoDate(new Date(item.plannedDate));
                const endIso = item.plannedEndDate
                    ? isoDate(new Date(item.plannedEndDate))
                    : startIso;
                if (!overlapsWeek(startIso, endIso)) continue;
                add(
                    item.assignedUser?.id,
                    item.assignedUser?.name,
                    item.assignedUser?.staffKind
                );
                if (Array.isArray(item.extraEngineers)) {
                    for (const extra of item.extraEngineers) {
                        add(
                            extra?.user?.id,
                            extra?.user?.name,
                            extra?.user?.staffKind
                        );
                    }
                }
            }

            for (const ev of events) {
                if (!ev?.startAt) continue;
                const startIso = isoDate(new Date(ev.startAt));
                const endIso = ev.endAt
                    ? isoDate(new Date(ev.endAt))
                    : startIso;
                if (!overlapsWeek(startIso, endIso)) continue;
                add(
                    ev.assignedUserId,
                    ev.assignedUser?.name,
                    ev.assignedUser?.staffKind
                );
            }

            for (const l of leave) {
                if (!l?.userId || !l.from) continue;
                const to = l.to || l.from;
                if (!overlapsWeek(l.from, to)) continue;
                add(l.userId, l.userName);
            }
        }

        return Array.from(byId.values()).sort(compareStaffForPlanning);
    })();

    function eventOnDay(ev: any, day: Date): boolean {
        if (!ev?.startAt) return false;
        const cellIso = isoDate(day);
        const startIso = isoDate(new Date(ev.startAt));
        const endIso = ev.endAt
            ? isoDate(new Date(ev.endAt))
            : startIso;
        return startIso <= cellIso && cellIso <= endIso;
    }

    function eventsForUserDay(userId: string, day: Date) {
        return events.filter(
            (ev) =>
                ev.assignedUserId === userId && eventOnDay(ev, day)
        );
    }

    function unassignedEventsOnDay(day: Date) {
        return events.filter(
            (ev) => !ev.assignedUserId && eventOnDay(ev, day)
        );
    }

    function eventAsBlock(ev: any) {
        if (ev.projectId && ev.assignedUserId) {
            const iso = isoDate(new Date(ev.startAt));
            const [y, m, d] = iso.split("-").map(Number);
            const start = ev.allDay
                ? new Date(y, m - 1, d, DAG_START_UUR, 0, 0)
                : new Date(ev.startAt);
            const end =
                ev.endAt && !ev.allDay
                    ? new Date(ev.endAt)
                    : new Date(y, m - 1, d, DAG_EIND_UUR, 0, 0);
            return {
                plannedDate: start,
                plannedEndDate: end,
            };
        }
        return {
            plannedDate: ev.startAt,
            plannedEndDate: ev.endAt ?? (ev.allDay ? ev.startAt : null),
        };
    }

    function dayJobCount(day: Date): number {
        const jobs = users.reduce(
            (sum, user) => sum + itemsForUserDay(user.id, day).length,
            0
        );
        const assignedEvents = users.reduce(
            (sum, user) =>
                sum + eventsForUserDay(user.id, day).length,
            0
        );
        return jobs + assignedEvents + unassignedEventsOnDay(day).length;
    }

    // Vaste dagkolom + flex-1 monteurs. Geen CSS-grid + 1fr: Safari/iPad
    // zet dan de rijhoogte fout (lege ruimte onder het blauwe dagvak) en
    // header/body-kolommen lopen uit de pas.
    const COL_DAY_PX = 120;
    const COL_USER_MIN_PX = 110;
    const GRID_GAP_PX = 8; // gap-2
    const userColCount = Math.max(users.length, 1);
    const minGridWidth =
        COL_DAY_PX +
        userColCount * COL_USER_MIN_PX +
        userColCount * GRID_GAP_PX;
    const colDayClass = "w-[120px] shrink-0";
    const colUserClass = "min-w-[110px] flex-1 basis-0";

    return (
        <section className="bg-white border border-gray-200 rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 pt-3 pb-2.5 border-b border-slate-100 bg-slate-50/60">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <h2 className="text-lg font-bold text-slate-900">
                        Weekoverzicht
                    </h2>
                    <span className="inline-flex items-center rounded-full bg-[#0066FF]/10 text-[#0066FF] text-xs font-semibold px-2.5 py-0.5">
                    Week {isoWeek(startOfWeek)}
                </span>
                    {onViewChange ? (
                        <div className="inline-flex rounded-lg border border-slate-200 bg-white/80 p-0.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => onViewChange("week")}
                                className={`
                                    px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition
                                    ${
                                        view === "week"
                                            ? "bg-[#0066FF] text-white shadow-sm"
                                            : "text-slate-600 hover:text-slate-900"
                                    }
                                `}
                            >
                                Week
                            </button>
                            <button
                                type="button"
                                onClick={() => onViewChange("month")}
                                className={`
                                    px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition
                                    ${
                                        view === "month"
                                            ? "bg-[#0066FF] text-white shadow-sm"
                                            : "text-slate-600 hover:text-slate-900"
                                    }
                                `}
                            >
                                Maand
                            </button>
                        </div>
                    ) : null}
                </div>

                {weekNavigation ? (
                    <button
                        type="button"
                        onClick={weekNavigation.onToday}
                        className="
                            shrink-0 text-sm font-semibold text-[#0066FF]
                            rounded-lg border border-[#0066FF]/25 bg-white
                            px-3 py-1.5 hover:bg-[#e8f0ff] transition
                        "
                    >
                        Vandaag
                    </button>
                ) : null}
            </div>

            {weekNavigation ? (
                <WeekNavBar navigation={weekNavigation} position="top" />
            ) : null}

            {users.length === 0 ? (
                <p className="text-slate-500 p-6">
                    Geen opdrachten met monteur ingepland deze week.
                </p>
            ) : (
                <div className="p-3 sm:p-4">
                    {/* Sticky namen t.o.v. main-scroll; overflow-x alleen op kind */}
                    <div
                        className={`
                            sticky top-0 z-30
                            -mx-3 sm:-mx-4 px-3 sm:px-4
                            bg-white border-b border-slate-200 shadow-sm
                            ${isDragging ? "pointer-events-none" : ""}
                        `}
                        data-planning-sticky-header
                    >
                        <div
                            ref={headerScrollRef}
                            className="
                                overflow-x-auto
                                [scrollbar-width:none]
                                [-ms-overflow-style:none]
                                [&::-webkit-scrollbar]:hidden
                            "
                            onScroll={() => syncHorizontalScroll("header")}
                        >
                            <div
                                className="flex flex-nowrap items-start gap-2 px-2 pb-2 pt-1 border-x border-transparent"
                                style={{
                                    minWidth: `${minGridWidth}px`,
                                }}
                            >
                                <div className={`${colDayClass} flex items-center justify-center px-2 pb-1 text-center`}>
                                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                        Dag
                                    </span>
                                </div>

                                {users.map((user) => {
                                    const jobs = weekJobCount(user.id);
                                    const { voornaam, achternaam } =
                                        monteurNameLines(user.name);
                                    const kind = parseStaffKind(
                                        (user as { staffKind?: string })
                                            .staffKind
                                    );
                                    const kindLabel =
                                        kind === "monteur"
                                            ? null
                                            : STAFF_KIND_LABELS[
                                                  kind as StaffKind
                                              ];

                                    return (
                                        <div
                                            key={user.id}
                                            className={`${colUserClass} px-1.5 py-1 text-center`}
                                        >
                                            <p className="text-sm font-semibold text-slate-800 leading-snug">
                                                {voornaam}
                                                {achternaam ? (
                                                    <>
                                                        <br />
                                                        {achternaam}
                                                    </>
                                                ) : null}
                                            </p>
                                            {kindLabel ? (
                                                <p className="text-[10px] font-semibold text-amber-700 mt-0.5">
                                                    {kind === "inlener"
                                                        ? "Inlener"
                                                        : "Stagiair"}
                                                </p>
                                            ) : null}
                                            <p className="text-[11px] text-slate-400 mt-0.5">
                                                {jobs === 0
                                                    ? "Niets gepland"
                                                    : `${jobs}× deze week`}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Dagen: horizontaal scrollen synchroon met kop */}
                    <div
                        ref={bodyScrollRef}
                        className="overflow-x-auto mt-2"
                        onScroll={() => syncHorizontalScroll("body")}
                    >
                        <div
                            className="space-y-2"
                            style={{ minWidth: `${minGridWidth}px` }}
                        >
                            {days.map((day) => {
                                const iso = isoDate(day);
                                const isToday = iso === todayIso;
                                const isFocused =
                                    !!focusDateIso && iso === focusDateIso;
                                const weekday = day.toLocaleDateString(
                                    "nl-NL",
                                    { weekday: "short" }
                                );
                                const dayNum = day.getDate();
                                const jobsDay = dayJobCount(day);
                                const marks = marksOn(iso, dayMarksLookup);
                                const vacationTone =
                                    !isFocused && !isToday
                                        ? vacationToneClass(marks.vacations)
                                        : "";

                                return (
                                    <div
                                        key={day.toISOString()}
                                        data-planning-day={iso}
                                        className={`
                                            flex flex-nowrap items-start gap-2
                                            w-full h-max rounded-2xl border px-2 py-2
                                            box-border transition scroll-mt-24
                                            ${
                                                isFocused
                                                    ? "border-[#0066FF] bg-[#e8f0ff]/70 shadow-[0_0_0_2px_rgba(0,102,255,0.25)]"
                                                    : isToday
                                                      ? "border-[#d6007e]/25 bg-slate-50/40"
                                                      : vacationTone
                                                        ? vacationTone
                                                        : "border-slate-100 bg-slate-50/40 hover:border-slate-200 hover:bg-white"
                                            }
                                        `}
                                        style={{
                                            minWidth: `${minGridWidth}px`,
                                        }}
                                    >
                                        <div
                                            className={`${colDayClass} flex flex-col gap-1 min-w-0`}
                                            onDragOver={
                                                onMoveAgenda
                                                    ? (e) => {
                                                          e.preventDefault();
                                                          e.dataTransfer.dropEffect =
                                                              "move";
                                                      }
                                                    : undefined
                                            }
                                            onDrop={
                                                onMoveAgenda
                                                    ? (e) => {
                                                          e.preventDefault();
                                                          const eventId =
                                                              e.dataTransfer.getData(
                                                                  "agendaEventId"
                                                              );
                                                          if (!eventId)
                                                              return;
                                                          onMoveAgenda({
                                                              eventId,
                                                              dateIso: iso,
                                                              engineerId: null,
                                                          });
                                                      }
                                                    : undefined
                                            }
                                        >
                                        <Link
                                            href={
                                                readOnly || pendingSchedule
                                                ? "#"
                                                : `/workorders/new?date=${iso}`
                                            }
                                            onClick={(e)=>{
                                                if(readOnly){
                                                    e.preventDefault();
                                                    return;
                                                }
                                                if(pendingSchedule){
                                                    e.preventDefault();
                                                    return;
                                                }
                                                if(onCreateAgenda){
                                                    e.preventDefault();
                                                    onCreateAgenda({
                                                        dateIso: iso,
                                                        x: e.clientX,
                                                        y: e.clientY,
                                                    });
                                                }
                                            }}
                                            title={
                                                pendingSchedule
                                                ? "Kies een monteurkolom hiernaast om in te plannen"
                                                : onCreateAgenda
                                                ? "Agenda-item of opdracht op deze dag"
                                                : "Opdracht inplannen op deze dag"
                                            }
                                            className={`
                                                group flex flex-col items-center justify-center
                                                rounded-xl px-2 py-2.5 transition min-h-[4rem]
                                                ${
                                                    isToday
                                                        ? "bg-[#d6007e] text-white shadow-sm shadow-[#d6007e]/25"
                                                        : "bg-[#e8f0ff]/70 text-slate-700 hover:bg-[#e8f0ff]"
                                                }
                                                ${
                                                    pendingSchedule
                                                        ? "opacity-80 cursor-default"
                                                        : ""
                                                }
                                            `}
                                        >
                                            <span
                                                className={`text-[11px] font-medium uppercase tracking-wide ${
                                                    isToday
                                                        ? "text-white/80"
                                                        : "text-[#0066FF]/70"
                                                }`}
                                            >
                                                {weekday}
                                            </span>
                                            <span className="text-lg font-bold leading-none mt-0.5 tabular-nums">
                                                {dayNum}
                                            </span>
                                            {marks.holiday ? (
                                                <span
                                                    className={`
                                                        text-[9px] font-semibold leading-tight
                                                        mt-1 text-center truncate max-w-full px-0.5
                                                        ${
                                                            isToday
                                                                ? "text-white"
                                                                : "text-[#d6007e]"
                                                        }
                                                    `}
                                                    title={marks.holiday}
                                                >
                                                    {marks.holiday}
                                                </span>
                                            ) : null}
                                            <span
                                                className={`text-[10px] mt-1 ${
                                                    isToday
                                                        ? "text-white/75"
                                                        : "text-slate-400"
                                                }`}
                                            >
                                                {jobsDay === 0
                                                    ? "Geen klussen"
                                                    : `${jobsDay} klus${jobsDay === 1 ? "" : "sen"}`}
                                            </span>
                            </Link>
                                        {marks.vacations.length > 0 ? (
                                            <div className="flex flex-col gap-0.5 w-full min-w-0">
                                                {marks.vacations.map((v) => (
                                                    <span
                                                        key={`${v.kind}-${v.shortName}`}
                                                        title={v.name}
                                                        className={`
                                                            text-[8px] font-semibold leading-tight
                                                            rounded-md px-1 py-0.5 text-center
                                                            truncate w-full
                                                            ${vacationChipClass(v.kind)}
                                                        `}
                                                    >
                                                        {v.shortName}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : null}

                                        {unassignedEventsOnDay(day).map((ev) => (
                                            <button
                                                key={ev.id}
                                                type="button"
                                                data-planning-agenda
                                                draggable={!!onMoveAgenda}
                                                onDragStart={
                                                    onMoveAgenda
                                                        ? (e) => {
                                                              setIsDragging(true);
                                                              e.dataTransfer.setData(
                                                                  "agendaEventId",
                                                                  ev.id
                                                              );
                                                              e.dataTransfer.setData(
                                                                  "text/plain",
                                                                  `agenda:${ev.id}`
                                                              );
                                                              e.dataTransfer.effectAllowed =
                                                                  "move";
                                                          }
                                                        : undefined
                                                }
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onActivityMenu?.({
                                                        target: {
                                                            kind: "agenda",
                                                            event: ev,
                                                        },
                                                        x: e.clientX,
                                                        y: e.clientY,
                                                    });
                                                }}
                                                className={`
                                                    w-full text-left rounded-lg px-1.5 py-1
                                                    ${
                                                        ev.projectId
                                                            ? "bg-[#fce7f3] border-2 border-[#d6007e] text-[#9d1760]"
                                                            : "bg-[#FFCC00] border-2 border-[#e6b800] text-slate-900"
                                                    }
                                                    text-[10px] font-bold
                                                    shadow-sm ring-1 ring-black/10
                                                    hover:brightness-95 transition
                                                    whitespace-normal break-words leading-snug
                                                    ${
                                                        onMoveAgenda
                                                            ? "cursor-grab active:cursor-grabbing"
                                                            : "cursor-pointer"
                                                    }
                                                `}
                                            >
                                                {ev.title}
                                                {ev.recurrenceFreq &&
                                                ev.recurrenceFreq !== "none"
                                                    ? " ↻"
                                                    : ""}
                                                {ev.notes ? (
                                                    <span className="block font-medium opacity-90 mt-0.5">
                                                        {ev.notes}
                                                    </span>
                                                ) : null}
                                            </button>
                                        ))}
                </div>

                                        <div className="relative flex flex-nowrap gap-2 flex-1 min-w-0">
                                        {isToday ? (
                                            <div
                                                className="absolute left-0 right-0 z-40 pointer-events-none"
                                                style={{
                                                    top: `${nuLijnTop}px`,
                                                }}
                                                aria-hidden
                                            >
                                                <span className="absolute right-full -translate-y-1/2 pr-1.5 text-[10px] font-bold tabular-nums text-[#0066FF] bg-white px-1 py-0.5 rounded shadow-sm leading-none whitespace-nowrap">
                                                    {nuLabel}
                                                </span>
                                                <div className="absolute -left-1 top-0 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#0066FF] ring-2 ring-white" />
                                                <div className="h-[2px] w-full bg-[#0066FF]" />
                                            </div>
                                        ) : null}
                                        {users.map((user) => {
                                            const verlof = leaveOn(
                                                user.id,
                                                day
                                            );
                                            const dayItems =
                                                itemsForUserDay(
                                                    user.id,
                                                    day
                                                );
                                            const dayEvents =
                                                eventsForUserDay(
                                                    user.id,
                                                    day
                                                );
                                            const isSickVerlof =
                                                !!verlof &&
                                                /ziek/i.test(
                                                    String(verlof.type || "")
                                                );
                                            const stagiaireOff =
                                                isStagiaireOffDay(
                                                    user.staffKind,
                                                    user.stagiaireUntil,
                                                    iso,
                                                    user.stagiaireDays
                                                );

                                            return (
                                                <div
                            key={user.id}
                                                    className={`${colUserClass} flex flex-col gap-1.5`}
                                                >
                                                    <div
                                                        data-planning-cell={`${iso}:${user.id}`}
                                                        className={`
                                                            relative rounded-xl overflow-visible
                                                            border transition
                                                            ${
                                                                isToday
                                                                    ? "border-[#d6007e]/35 bg-[#fff5fa]"
                                                                    : "border-slate-200/80 bg-white"
                                                            }
                                                            ${
                                                                verlof
                                                                    ? "border-orange-200"
                                                                    : ""
                                                            }
                                                            ${
                                                                stagiaireOff
                                                                    ? "bg-slate-100/90"
                                                                    : ""
                                                            }
                                                            ${
                                                                pendingSchedule
                                                                && onSchedulePending
                                                                && !verlofBezetHeleDag(verlof)
                                                                    ? "cursor-pointer ring-1 ring-[#0066FF]/20 hover:ring-[#0066FF]/45"
                                                                    : onCreateAgenda && !verlofBezetHeleDag(verlof)
                                                                    ? "cursor-pointer"
                                                                    : ""
                                                            }
                                                        `}
                            style={{
                                                            minHeight: `${DAG_HOOGTE}px`,
                                                        }}
                                                        onClick={
                                                            pendingSchedule
                                                            && onSchedulePending
                                                            && !verlofBezetHeleDag(verlof)
                                                                ? (e) => {
                                                                      const target =
                                                                          e.target as HTMLElement;
                                                                      if (
                                                                          target.closest(
                                                                              "[data-planning-job]"
                                                                          )
                                                                          || target.closest(
                                                                              "[data-planning-agenda]"
                                                                          )
                                                                          || target.closest(
                                                                              "a"
                                                                          )
                                                                          || target.closest(
                                                                              "button"
                                                                          )
                                                                      ) {
                                                                          return;
                                                                      }
                                                                      const hour =
                                                                          hourFromClientY(
                                                                              e.clientY,
                                                                              e.currentTarget
                                                                          );
                                                                      if (
                                                                          verlofBezetUur(
                                                                              verlof,
                                                                              hour
                                                                          )
                                                                      ) {
                                                                          return;
                                                                      }
                                                                      onSchedulePending(
                                                                          {
                                                                              dateIso:
                                                                                  iso,
                                                                              hour,
                                                                              engineerId:
                                                                                  user.id,
                                                                          }
                                                                      );
                                                                  }
                                                                : onCreateAgenda && !verlofBezetHeleDag(verlof)
                                                                ? (e) => {
                                                                      const target =
                                                                          e.target as HTMLElement;
                                                                      if (
                                                                          target.closest(
                                                                              "[data-planning-job]"
                                                                          )
                                                                          || target.closest(
                                                                              "[data-planning-agenda]"
                                                                          )
                                                                          || target.closest(
                                                                              "a"
                                                                          )
                                                                          || target.closest(
                                                                              "button"
                                                                          )
                                                                      ) {
                                                                          return;
                                                                      }
                                                                      const hour =
                                                                          hourFromClientY(
                                                                              e.clientY,
                                                                              e.currentTarget
                                                                          );
                                                                      if (
                                                                          verlofBezetUur(
                                                                              verlof,
                                                                              hour
                                                                          )
                                                                      ) {
                                                                          return;
                                                                      }
                                                                      onCreateAgenda({
                                                                          dateIso: iso,
                                                                          hour,
                                                                          engineerId: user.id,
                                                                          x: e.clientX,
                                                                          y: e.clientY,
                                                                      });
                                                                  }
                                                                : undefined
                                                        }
                                                        onDragOver={
                                                            (onMovePlan ||
                                                                onMoveAgenda) &&
                                                            !verlofBezetHeleDag(verlof)
                                                                ? (e) => {
                                                                      e.preventDefault();
                                                                      e.dataTransfer.dropEffect =
                                                                          "move";
                                                                      const hour =
                                                                          hourFromClientY(
                                                                              e.clientY,
                                                                              e.currentTarget
                                                                          );
                                                                      const cellKey = `${iso}:${user.id}`;
                                                                      const durationHours =
                                                                          dragMetaRef
                                                                              .current
                                                                              ?.durationHours ??
                                                                          1;
                                                                      setDragPreview(
                                                                          (
                                                                              prev
                                                                          ) =>
                                                                              prev &&
                                                                              prev.cellKey ===
                                                                                  cellKey &&
                                                                              prev.hour ===
                                                                                  hour &&
                                                                              prev.durationHours ===
                                                                                  durationHours
                                                                                  ? prev
                                                                                  : {
                                                                                        cellKey,
                                                                                        hour,
                                                                                        durationHours,
                                                                                    }
                                                                      );
                                                                  }
                                                                : undefined
                                                        }
                                                        onDragLeave={
                                                            (onMovePlan ||
                                                                onMoveAgenda) &&
                                                            !verlofBezetHeleDag(verlof)
                                                                ? (e) => {
                                                                      const related =
                                                                          e.relatedTarget as Node | null;
                                                                      if (
                                                                          related &&
                                                                          e.currentTarget.contains(
                                                                              related
                                                                          )
                                                                      ) {
                                                                          return;
                                                                      }
                                                                      setDragPreview(
                                                                          (
                                                                              prev
                                                                          ) =>
                                                                              prev?.cellKey ===
                                                                              `${iso}:${user.id}`
                                                                                  ? null
                                                                                  : prev
                                                                      );
                                                                  }
                                                                : undefined
                                                        }
                                                        onDrop={
                                                            (onMovePlan ||
                                                                onMoveAgenda) &&
                                                            !verlofBezetHeleDag(verlof)
                                                                ? (e) => {
                                                                      e.preventDefault();
                                                                      setDragPreview(
                                                                          null
                                                                      );
                                                                      const hour =
                                                                          hourFromClientY(
                                                                              e.clientY,
                                                                              e.currentTarget
                                                                          );
                                                                      if (
                                                                          verlofBezetUur(
                                                                              verlof,
                                                                              hour
                                                                          )
                                                                      ) {
                                                                          return;
                                                                      }
                                                                      const agendaEventId =
                                                                          e.dataTransfer.getData(
                                                                              "agendaEventId"
                                                                          );
                                                                      if (
                                                                          agendaEventId &&
                                                                          onMoveAgenda
                                                                      ) {
                                                                          onMoveAgenda(
                                                                              {
                                                                                  eventId:
                                                                                      agendaEventId,
                                                                                  dateIso:
                                                                                      iso,
                                                                                  hour,
                                                                                  engineerId:
                                                                                      user.id,
                                                                              }
                                                                          );
                                                                          return;
                                                                      }
                                                                      const workorderId =
                                                                          e.dataTransfer.getData(
                                                                              "workorderId"
                                                                          );
                                                                      if (
                                                                          !workorderId ||
                                                                          !onMovePlan
                                                                      ) {
                                                                          return;
                                                                      }
                                                                      const fromEngineerId =
                                                                          e.dataTransfer.getData(
                                                                              "fromEngineerId"
                                                                          ) ||
                                                                          undefined;
                                                                      onMovePlan(
                                                                          {
                                                                              workorderId,
                                                                              dateIso:
                                                                                  iso,
                                                                              hour,
                                                                              engineerId:
                                                                                  user.id,
                                                                              fromEngineerId,
                                                                          }
                                                                      );
                                                                  }
                                                                : undefined
                                                        }
                                                    >
                                                        {stagiaireOff ? (
                                                            <div
                                                                className="
                                                                    planning-stagiaire-off
                                                                    absolute inset-0 z-[1]
                                                                    pointer-events-none
                                                                    rounded-xl
                                                                "
                                                                title="Stagiair werkt deze dag niet (volgens gebruikersinstelling). Kantoor kan toch inplannen."
                                                                aria-hidden
                                                            />
                                                        ) : null}

                                                        {!verlofBezetHeleDag(verlof) &&
                                                            uurLijnen.map(
                                                                (uur) => {
                                                                    const top =
                                                                        (uur -
                                                                            DAG_START_UUR) *
                                                                            PX_PER_UUR +
                                                                        DAG_PADDING_TOP;
                                                return (
                                                                        <div
                                                                            key={
                                                                                uur
                                                                            }
                                                                            className="absolute left-0 right-0 border-t border-dashed border-slate-100 pointer-events-none"
                                                                            style={{
                                                                                top: `${top}px`,
                                                                            }}
                                                                        >
                                                                            <span className="absolute left-1 -top-2 text-[9px] text-slate-300 tabular-nums select-none">
                                                                                {String(
                                                                                    uur
                                                                                ).padStart(
                                                                                    2,
                                                                                    "0"
                                                                                )}
                                                                            </span>
                                                    </div>
                                                );
                                                                }
                                                            )}

                                                        {verlof ? (
                                                            <div
                                                                title={verlofPlanningLabel(
                                                                    verlof.type,
                                                                    verlof.reden,
                                                                    verlof.omvang,
                                                                    verlof.dagdeel
                                                                )}
                                                                onClick={
                                                                    /ziek/i.test(
                                                                        String(
                                                                            verlof.type ||
                                                                                ""
                                                                        )
                                                                    ) && onActivityMenu
                                                                        ? (e) => {
                                                                              e.stopPropagation();
                                                                              onActivityMenu({
                                                                                  target: {
                                                                                      kind: "sick",
                                                                                      leave: verlof,
                                                                                      dateIso: iso,
                                                                                  },
                                                                                  x: e.clientX,
                                                                                  y: e.clientY,
                                                                              });
                                                                          }
                                                                        : undefined
                                                                }
                                                                className={
                                                                    /ziek/i.test(
                                                                        String(
                                                                            verlof.type ||
                                                                                ""
                                                                        )
                                                                    )
                                                                        ? `
                                                                    absolute left-1 w-[calc(50%-6px)]
                                                                    bg-gradient-to-b from-red-500 to-red-600
                                                                    text-white text-xs
                                                                    rounded-lg px-1
                                                                    text-center font-semibold
                                                                    flex flex-col items-center justify-center gap-0.5
                                                                    z-10
                                                                    ${onActivityMenu ? "cursor-pointer hover:from-red-600 hover:to-red-700" : ""}
                                                                `
                                                                        : `
                                                                    absolute left-1 right-1
                                                                    bg-gradient-to-b from-orange-50 to-orange-100/80
                                                                    text-orange-800 text-xs
                                                                    rounded-lg px-2
                                                                    text-center font-medium
                                                                    flex flex-col items-center justify-center gap-0.5
                                                                    z-10
                                                                `
                                                                }
                                                                style={verlofBlokStijl(verlof)}
                                                            >
                                                                <span className="text-base leading-none">
                                                                    {/ziek/i.test(
                                                                        String(
                                                                            verlof.type ||
                                                                                ""
                                                                        )
                                                                    )
                                                                        ? "✚"
                                                                        : "🌴"}
                                                                </span>
                                                                <span className="leading-tight px-0.5">
                                                                    {verlofPlanningLabel(
                                                                        verlof.type,
                                                                        verlof.reden,
                                                                        verlof.omvang,
                                                                        verlof.dagdeel
                                                                    )}
                                                                </span>
                                                            </div>
                                                        ) : null}

                                                        {dayItems.map(
                                                            (item) => {
                                                                const basePos =
                                                                    blokPositie(
                                                                        item,
                                                                        day
                                                                    );
                                                                const override =
                                                                    resizeOverride?.kind ===
                                                                        "workorder" &&
                                                                    resizeOverride.id ===
                                                                        item.id
                                                                        ? resizeOverride
                                                                        : null;
                                                                const pos =
                                                                    override
                                                                        ? {
                                                                              beginUur:
                                                                                  override.beginUur,
                                                                              eindUur:
                                                                                  override.eindUur,
                                                                              top:
                                                                                  (override.beginUur -
                                                                                      DAG_START_UUR) *
                                                                                      PX_PER_UUR +
                                                                                  DAG_PADDING_TOP,
                                                                              height: Math.max(
                                                                                  40,
                                                                                  (override.eindUur -
                                                                                      override.beginUur) *
                                                                                      PX_PER_UUR
                                                                              ),
                                                                          }
                                                                        : basePos;
                                                                const color =
                                                                    (item
                                                                        .customer
                                                                        ?.color ??
                                                                        item
                                                                            .project
                                                                            ?.customer
                                                                            ?.color) ??
                                                                    "#2563eb";

                                                                const timeLabel = `${formatUurLabel(pos.beginUur)}–${formatUurLabel(pos.eindUur)}`;
                                                                const cellKey = `${iso}:${user.id}`;
                                                                const plaatsnaam =
                                                                    String(
                                                                        item.city ||
                                                                            item
                                                                                .project
                                                                                ?.plaats ||
                                                                            ""
                                                                    ).trim() ||
                                                                    null;
                                                                const hasConflict =
                                                                    conflictWoSet.has(
                                                                        item.id
                                                                    );

                                                                return (
                                                                    <div
                                                                        key={
                                                                            item.id
                                                                        }
                                                                        draggable={
                                                                            !!onMovePlan &&
                                                                            !resizingRef.current
                                                                        }
                                                                        onDragStart={
                                                                            onMovePlan
                                                                                ? (e) => {
                                                                                      if (
                                                                                          resizingRef.current
                                                                                      ) {
                                                                                          e.preventDefault();
                                                                                          return;
                                                                                      }
                                                                                      hideNativeDragGhost(
                                                                                          e
                                                                                      );
                                                                                      setIsDragging(
                                                                                          true
                                                                                      );
                                                                                      const durationHours =
                                                                                          Math.max(
                                                                                              0.25,
                                                                                              pos.eindUur -
                                                                                                  pos.beginUur
                                                                                          );
                                                                                      dragMetaRef.current =
                                                                                          {
                                                                                              durationHours,
                                                                                          };
                                                                                      setDragItem(
                                                                                          {
                                                                                              kind: "workorder",
                                                                                              id: item.id,
                                                                                              durationHours,
                                                                                              color,
                                                                                              title:
                                                                                                  (item
                                                                                                      .customer
                                                                                                      ?.name ??
                                                                                                      item
                                                                                                          .project
                                                                                                          ?.customer
                                                                                                          ?.name) ??
                                                                                                  "Onbekende klant",
                                                                                              subtitle:
                                                                                                  item
                                                                                                      .project
                                                                                                      ?.name ??
                                                                                                  item.title,
                                                                                          }
                                                                                      );
                                                                                      e.dataTransfer.setData(
                                                                                          "workorderId",
                                                                                          item.id
                                                                                      );
                                                                                      e.dataTransfer.setData(
                                                                                          "fromEngineerId",
                                                                                          user.id
                                                                                      );
                                                                                      e.dataTransfer.setData(
                                                                                          "text/plain",
                                                                                          `workorder:${item.id}`
                                                                                      );
                                                                                      e.dataTransfer.effectAllowed =
                                                                                          "move";
                                                                                  }
                                                                                : undefined
                                                                        }
                                                                        title={
                                                                            hasConflict
                                                                                ? "Planningsconflict"
                                                                                : undefined
                                                                        }
                                                                        className={`
                                                                            group/job absolute text-white
                                                                            rounded-lg px-2 py-1
                                                                            leading-tight overflow-hidden
                                                                            shadow-sm
                                                                            hover:brightness-110 hover:shadow-md
                                                                            transition z-[5]
                                                                            ${
                                                                                hasConflict
                                                                                    ? "ring-2 ring-[#d6007e] ring-offset-1 ring-offset-white z-[6]"
                                                                                    : "ring-1 ring-black/10"
                                                                            }
                                                                            ${
                                                                                onMovePlan
                                                                                    ? "cursor-grab active:cursor-grabbing"
                                                                                    : ""
                                                                            }
                                                                            ${
                                                                                dragItem?.kind ===
                                                                                    "workorder" &&
                                                                                dragItem.id ===
                                                                                    item.id
                                                                                    ? "opacity-30"
                                                                                    : ""
                                                                            }
                                                                        `}
                                                                        data-planning-job
                                                                        data-planning-conflict={
                                                                            hasConflict
                                                                                ? "true"
                                                                                : undefined
                                                                        }
                                                                        style={{
                                                                            backgroundColor:
                                                                                color,
                                                                            top: `${pos.top}px`,
                                                                            height: `${pos.height}px`,
                                                                            left: isSickVerlof
                                                                                ? "50%"
                                                                                : "4px",
                                                                            right: "4px",
                                                                        }}
                                                                    >
                                                                        {onResizePlan ? (
                                                                            <>
                                                                                <button
                                                                                    type="button"
                                                                                    aria-label="Starttijd aanpassen"
                                                                                    className="
                                                                                        absolute left-1/2 -translate-x-1/2 -top-0.5 z-20
                                                                                        flex h-2 w-3.5 items-center justify-center
                                                                                        rounded bg-white/95 text-slate-600
                                                                                        shadow-sm ring-1 ring-black/10
                                                                                        cursor-ns-resize
                                                                                        opacity-80 hover:opacity-100
                                                                                    "
                                                                                    onMouseDown={(e) => {
                                                                                        e.preventDefault();
                                                                                        e.stopPropagation();
                                                                                    }}
                                                                                    onPointerDown={(e) => {
                                                                                        e.preventDefault();
                                                                                        e.stopPropagation();
                                                                                        resizingRef.current =
                                                                                            {
                                                                                                kind: "workorder",
                                                                                                id: item.id,
                                                                                                edge: "start",
                                                                                                cellKey,
                                                                                                beginUur:
                                                                                                    pos.beginUur,
                                                                                                eindUur:
                                                                                                    pos.eindUur,
                                                                                            };
                                                                                        setResizeOverride(
                                                                                            {
                                                                                                kind: "workorder",
                                                                                                id: item.id,
                                                                                                beginUur:
                                                                                                    pos.beginUur,
                                                                                                eindUur:
                                                                                                    pos.eindUur,
                                                                                            }
                                                                                        );
                                                                                        setIsDragging(
                                                                                            true
                                                                                        );
                                                                                    }}
                                                                                >
                                                                                    <span className="text-[6px] leading-none">
                                                                                        ▲
                                                                                    </span>
                                                                                </button>
                                                                                <button
                                                                                    type="button"
                                                                                    aria-label="Eindtijd aanpassen"
                                                                                    className="
                                                                                        absolute left-1/2 -translate-x-1/2 -bottom-0.5 z-20
                                                                                        flex h-2 w-3.5 items-center justify-center
                                                                                        rounded bg-white/95 text-slate-600
                                                                                        shadow-sm ring-1 ring-black/10
                                                                                        cursor-ns-resize
                                                                                        opacity-80 hover:opacity-100
                                                                                    "
                                                                                    onMouseDown={(e) => {
                                                                                        e.preventDefault();
                                                                                        e.stopPropagation();
                                                                                    }}
                                                                                    onPointerDown={(e) => {
                                                                                        e.preventDefault();
                                                                                        e.stopPropagation();
                                                                                        resizingRef.current =
                                                                                            {
                                                                                                kind: "workorder",
                                                                                                id: item.id,
                                                                                                edge: "end",
                                                                                                cellKey,
                                                                                                beginUur:
                                                                                                    pos.beginUur,
                                                                                                eindUur:
                                                                                                    pos.eindUur,
                                                                                            };
                                                                                        setResizeOverride(
                                                                                            {
                                                                                                kind: "workorder",
                                                                                                id: item.id,
                                                                                                beginUur:
                                                                                                    pos.beginUur,
                                                                                                eindUur:
                                                                                                    pos.eindUur,
                                                                                            }
                                                                                        );
                                                                                        setIsDragging(
                                                                                            true
                                                                                        );
                                                                                    }}
                                                                                >
                                                                                    <span className="text-[6px] leading-none">
                                                                                        ▼
                                                                                    </span>
                                                                                </button>
                                                                            </>
                                                                        ) : null}

                                                                        <div
                                                                            role="button"
                                                                            tabIndex={0}
                                                                            className="block h-full overflow-hidden cursor-pointer"
                                                                            onClick={(e) => {
                                                                                if (
                                                                                    Date.now() <
                                                                                        suppressClickUntilRef.current ||
                                                                                    resizeOverride
                                                                                ) {
                                                                                    e.preventDefault();
                                                                                    e.stopPropagation();
                                                                                    return;
                                                                                }
                                                                                e.stopPropagation();
                                                                                onActivityMenu?.({
                                                                                    target: {
                                                                                        kind: "workorder",
                                                                                        workorder: item,
                                                                                    },
                                                                                    x: e.clientX,
                                                                                    y: e.clientY,
                                                                                });
                                                                            }}
                                                                        >
                                                                            <div className="flex items-start justify-between gap-1">
                                                                                <span className="text-[11px] font-bold opacity-95 tabular-nums leading-none pt-0.5 min-w-0 truncate flex items-center gap-1">
                                                                                    {hasConflict ? (
                                                                                        <span
                                                                                            className="
                                                                                                shrink-0 inline-flex h-3.5 min-w-3.5
                                                                                                items-center justify-center
                                                                                                rounded bg-white text-[#d6007e]
                                                                                                text-[9px] font-black leading-none
                                                                                            "
                                                                                            aria-label="Planningsconflict"
                                                                                        >
                                                                                            !
                                                                                        </span>
                                                                                    ) : null}
                                                                                    {timeLabel}
                                                                                </span>
                                                                                {showStatusIcons ? (
                                                                                    <PlanningStatusIcon
                                                                                        status={
                                                                                            item.status
                                                                                        }
                                                                                    />
                                                                                ) : null}
                                                                            </div>

                                                                            <span className="text-[12px] block truncate font-semibold">
                                                                                {(item
                                                                                    .customer
                                                                                    ?.name ??
                                                                                    item
                                                                                        .project
                                                                                        ?.customer
                                                                                        ?.name) ??
                                                                                    "Onbekende klant"}
                                                                            </span>

                                                                            <strong className="text-[11px] block truncate font-medium opacity-90">
                                                                                {item
                                                                                    .project
                                                                                    ?.name ??
                                                                                    item.title}
                                                                            </strong>

                                                                            {item.project
                                                                                ?.name &&
                                                                            item.title ? (
                                                                                <span className="text-[10px] block truncate opacity-90 mt-0.5">
                                                                                    {
                                                                                        item.title
                                                                                    }
                                                                                </span>
                                                                            ) : null}

                                                                            {plaatsnaam ? (
                                                                                <span
                                                                                    className="text-[10px] block break-words line-clamp-2 leading-snug opacity-90 mt-0.5 min-w-0"
                                                                                    title={
                                                                                        plaatsnaam
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        plaatsnaam
                                                                                    }
                                                                                </span>
                                                                            ) : null}

                                                                            {(() => {
                                                                                const crew =
                                                                                    jobCrewLine(
                                                                                        item,
                                                                                        user.id,
                                                                                        true
                                                                                    );
                                                                                return (
                                                                                    <span
                                                                                        className={`
                                                                                            text-[10px] block truncate mt-0.5
                                                                                            ${
                                                                                                crew.solo
                                                                                                    ? "opacity-80"
                                                                                                    : "font-semibold opacity-95"
                                                                                            }
                                                                                        `}
                                                                                        title={
                                                                                            crew.text
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            crew.text
                                                                                        }
                                                                                    </span>
                                                                                );
                                                                            })()}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            }
                                                        )}

                                                        {dayEvents.map((ev) => {
                                                            const basePos =
                                                                blokPositie(
                                                                    eventAsBlock(
                                                                        ev
                                                                    ),
                                                                    day
                                                                );
                                                            const override =
                                                                resizeOverride?.kind ===
                                                                    "agenda" &&
                                                                resizeOverride.id ===
                                                                    ev.id
                                                                    ? resizeOverride
                                                                    : null;
                                                            const pos = override
                                                                ? {
                                                                      beginUur:
                                                                          override.beginUur,
                                                                      eindUur:
                                                                          override.eindUur,
                                                                      top:
                                                                          (override.beginUur -
                                                                              DAG_START_UUR) *
                                                                              PX_PER_UUR +
                                                                          DAG_PADDING_TOP,
                                                                      height: Math.max(
                                                                          40,
                                                                          (override.eindUur -
                                                                              override.beginUur) *
                                                                              PX_PER_UUR
                                                                      ),
                                                                  }
                                                                : basePos;
                                                            const projectCard =
                                                                projectEventCardFields(
                                                                    ev
                                                                );
                                                            const timeLabel =
                                                                !override &&
                                                                ev.allDay &&
                                                                !projectCard
                                                                    ? "Hele dag"
                                                                    : `${formatUurLabel(pos.beginUur)}${
                                                                          ev.endAt ||
                                                                          override ||
                                                                          projectCard
                                                                              ? `–${formatUurLabel(pos.eindUur)}`
                                                                              : ""
                                                                      }`;
                                                            const cellKey = `${iso}:${user.id}`;
                                                            const canResize =
                                                                !!onResizeAgenda;
                                                            const hasConflict =
                                                                conflictEvSet.has(
                                                                    ev.id
                                                                );
                                                            const projectCrew =
                                                                projectCard &&
                                                                ev.projectId
                                                                    ? projectEventCrewLine(
                                                                          events.filter(
                                                                              (
                                                                                  other: {
                                                                                      projectId?: string | null;
                                                                                  }
                                                                              ) =>
                                                                                  other.projectId ===
                                                                                      ev.projectId &&
                                                                                  eventOnDay(
                                                                                      other,
                                                                                      day
                                                                                  )
                                                                          ),
                                                                          ev.projectId,
                                                                          user.id,
                                                                          true
                                                                      )
                                                                    : null;

                                                            return (
                                                                <div
                                                                    key={ev.id}
                                                                    data-planning-agenda
                                                                    data-planning-conflict={
                                                                        hasConflict
                                                                            ? "true"
                                                                            : undefined
                                                                    }
                                                                    draggable={
                                                                        !!onMoveAgenda &&
                                                                        !resizingRef.current
                                                                    }
                                                                    onDragStart={
                                                                        onMoveAgenda
                                                                            ? (e) => {
                                                                                  if (
                                                                                      resizingRef.current
                                                                                  ) {
                                                                                      e.preventDefault();
                                                                                      return;
                                                                                  }
                                                                                  hideNativeDragGhost(
                                                                                      e
                                                                                  );
                                                                                  setIsDragging(
                                                                                      true
                                                                                  );
                                                                                  const durationHours =
                                                                                      Math.max(
                                                                                          0.25,
                                                                                          pos.eindUur -
                                                                                              pos.beginUur
                                                                                      );
                                                                                  dragMetaRef.current =
                                                                                      {
                                                                                          durationHours,
                                                                                      };
                                                                                  setDragItem(
                                                                                      {
                                                                                          kind: "agenda",
                                                                                          id: ev.id,
                                                                                          durationHours,
                                                                                          color: projectCard
                                                                                              ? projectCard.color
                                                                                              : "#FFCC00",
                                                                                          title: projectCard
                                                                                              ? projectCard.customer
                                                                                              : ev.title,
                                                                                          subtitle:
                                                                                              projectCard
                                                                                                  ? projectCard.locatie
                                                                                                  : ev.notes ||
                                                                                                    null,
                                                                                      }
                                                                                  );
                                                                                  e.dataTransfer.setData(
                                                                                      "agendaEventId",
                                                                                      ev.id
                                                                                  );
                                                                                  e.dataTransfer.setData(
                                                                                      "text/plain",
                                                                                      `agenda:${ev.id}`
                                                                                  );
                                                                                  e.dataTransfer.effectAllowed =
                                                                                      "move";
                                                                              }
                                                                            : undefined
                                                                    }
                                                                    onClick={(e) => {
                                                                        if (
                                                                            Date.now() <
                                                                                suppressClickUntilRef.current ||
                                                                            resizeOverride
                                                                        ) {
                                                                            e.preventDefault();
                                                                            e.stopPropagation();
                                                                            return;
                                                                        }
                                                                        e.stopPropagation();
                                                                        onActivityMenu?.({
                                                                            target: {
                                                                                kind: "agenda",
                                                                                event: ev,
                                                                            },
                                                                            x: e.clientX,
                                                                            y: e.clientY,
                                                                        });
                                                                    }}
                                                                    title={
                                                                        hasConflict
                                                                            ? `Planningsconflict · ${projectCard?.customer ?? ev.title}`
                                                                            : projectCard
                                                                              ? `${projectCard.customer} · ${projectCard.locatie}`
                                                                              : ev.title
                                                                    }
                                                                    className={`
                                                                        absolute text-left
                                                                        rounded-lg px-2 py-1
                                                                        leading-tight
                                                                        ${
                                                                            projectCard
                                                                                ? "text-white"
                                                                                : "bg-[#FFCC00] text-slate-900"
                                                                        }
                                                                        ${
                                                                            projectCard
                                                                                ? "shadow-sm"
                                                                                : "border-2 shadow-sm"
                                                                        }
                                                                        hover:brightness-110 hover:shadow-md
                                                                        transition z-[5] cursor-pointer overflow-hidden
                                                                        ${
                                                                            hasConflict
                                                                                ? "ring-2 ring-[#d6007e] ring-offset-1 ring-offset-white z-[6]"
                                                                                : projectCard
                                                                                  ? "ring-1 ring-black/10"
                                                                                  : "border-[#e6b800] ring-1 ring-black/10"
                                                                        }
                                                                        ${
                                                                            onMoveAgenda
                                                                                ? "cursor-grab active:cursor-grabbing"
                                                                                : "cursor-pointer"
                                                                        }
                                                                        ${
                                                                            dragItem?.kind ===
                                                                                "agenda" &&
                                                                            dragItem.id ===
                                                                                ev.id
                                                                                ? "opacity-30"
                                                                                : ""
                                                                        }
                                                                    `}
                                                                    style={{
                                                                        top: `${pos.top}px`,
                                                                        height: `${pos.height}px`,
                                                                        left: isSickVerlof
                                                                            ? "50%"
                                                                            : "4px",
                                                                        right: "4px",
                                                                        ...(projectCard
                                                                            ? {
                                                                                  backgroundColor:
                                                                                      projectCard.color,
                                                                              }
                                                                            : {}),
                                                                    }}
                                                                >
                                                                    {canResize ? (
                                                                        <>
                                                                            <button
                                                                                type="button"
                                                                                aria-label="Starttijd aanpassen"
                                                                                className="
                                                                                    absolute left-1/2 -translate-x-1/2 -top-0.5 z-20
                                                                                    flex h-2 w-3.5 items-center justify-center
                                                                                    rounded bg-white/95 text-slate-600
                                                                                    shadow-sm ring-1 ring-black/10
                                                                                    cursor-ns-resize
                                                                                    opacity-80 hover:opacity-100
                                                                                "
                                                                                onMouseDown={(
                                                                                    e
                                                                                ) => {
                                                                                    e.preventDefault();
                                                                                    e.stopPropagation();
                                                                                }}
                                                                                onPointerDown={(
                                                                                    e
                                                                                ) => {
                                                                                    e.preventDefault();
                                                                                    e.stopPropagation();
                                                                                    resizingRef.current =
                                                                                        {
                                                                                            kind: "agenda",
                                                                                            id: ev.id,
                                                                                            edge: "start",
                                                                                            cellKey,
                                                                                            beginUur:
                                                                                                pos.beginUur,
                                                                                            eindUur:
                                                                                                pos.eindUur,
                                                                                        };
                                                                                    setResizeOverride(
                                                                                        {
                                                                                            kind: "agenda",
                                                                                            id: ev.id,
                                                                                            beginUur:
                                                                                                pos.beginUur,
                                                                                            eindUur:
                                                                                                pos.eindUur,
                                                                                        }
                                                                                    );
                                                                                    setIsDragging(
                                                                                        true
                                                                                    );
                                                                                }}
                                                                            >
                                                                                <span className="text-[6px] leading-none">
                                                                                    ▲
                                                                                </span>
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                aria-label="Eindtijd aanpassen"
                                                                                className="
                                                                                    absolute left-1/2 -translate-x-1/2 -bottom-0.5 z-20
                                                                                    flex h-2 w-3.5 items-center justify-center
                                                                                    rounded bg-white/95 text-slate-600
                                                                                    shadow-sm ring-1 ring-black/10
                                                                                    cursor-ns-resize
                                                                                    opacity-80 hover:opacity-100
                                                                                "
                                                                                onMouseDown={(
                                                                                    e
                                                                                ) => {
                                                                                    e.preventDefault();
                                                                                    e.stopPropagation();
                                                                                }}
                                                                                onPointerDown={(
                                                                                    e
                                                                                ) => {
                                                                                    e.preventDefault();
                                                                                    e.stopPropagation();
                                                                                    resizingRef.current =
                                                                                        {
                                                                                            kind: "agenda",
                                                                                            id: ev.id,
                                                                                            edge: "end",
                                                                                            cellKey,
                                                                                            beginUur:
                                                                                                pos.beginUur,
                                                                                            eindUur:
                                                                                                pos.eindUur,
                                                                                        };
                                                                                    setResizeOverride(
                                                                                        {
                                                                                            kind: "agenda",
                                                                                            id: ev.id,
                                                                                            beginUur:
                                                                                                pos.beginUur,
                                                                                            eindUur:
                                                                                                pos.eindUur,
                                                                                        }
                                                                                    );
                                                                                    setIsDragging(
                                                                                        true
                                                                                    );
                                                                                }}
                                                                            >
                                                                                <span className="text-[6px] leading-none">
                                                                                    ▼
                                                                                </span>
                                                                            </button>
                                                                        </>
                                                                    ) : null}
                                                                    <div className="h-full overflow-hidden">
                                                                        <span className="text-[11px] font-bold tabular-nums leading-none block truncate pt-0.5">
                                                                            {
                                                                                timeLabel
                                                                            }
                                                                            {!projectCard &&
                                                                            ev.recurrenceFreq &&
                                                                            ev.recurrenceFreq !==
                                                                                "none"
                                                                                ? " ↻"
                                                                                : ""}
                                                                        </span>
                                                                        {projectCard ? (
                                                                            <>
                                                                                <span className="text-[12px] block truncate font-semibold">
                                                                                    {
                                                                                        projectCard.customer
                                                                                    }
                                                                                </span>
                                                                                <strong className="text-[11px] block truncate font-medium opacity-90">
                                                                                    {
                                                                                        projectCard.locatie
                                                                                    }
                                                                                </strong>
                                                                                {projectCard.plaats ? (
                                                                                    <span className="text-[10px] block break-words line-clamp-2 leading-snug opacity-90 mt-0.5">
                                                                                        {
                                                                                            projectCard.plaats
                                                                                        }
                                                                                    </span>
                                                                                ) : null}
                                                                                {projectCrew ? (
                                                                                    <span
                                                                                        className={`text-[10px] block truncate mt-0.5 ${
                                                                                            projectCrew.solo
                                                                                                ? "opacity-80"
                                                                                                : "font-semibold opacity-95"
                                                                                        }`}
                                                                                        title={
                                                                                            projectCrew.text
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            projectCrew.text
                                                                                        }
                                                                                    </span>
                                                                                ) : null}
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <strong className="text-[12px] block truncate font-semibold mt-0.5">
                                                                                    {
                                                                                        ev.title
                                                                                    }
                                                                                </strong>
                                                                                {ev.notes ? (
                                                                                    <span className="text-[10px] block truncate opacity-90">
                                                                                        {
                                                                                            ev.notes
                                                                                        }
                                                                                    </span>
                                                                                ) : null}
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                        {dragPreview?.cellKey ===
                                                        `${iso}:${user.id}` ? (
                                                            (() => {
                                                                const startUur =
                                                                    dragPreview.hour;
                                                                const eindUur =
                                                                    Math.min(
                                                                        DAG_EIND_UUR,
                                                                        dragPreview.hour +
                                                                            dragPreview.durationHours
                                                                    );
                                                                const tijdLabel = `${formatUurLabel(startUur)}–${formatUurLabel(eindUur)}`;
                                                                const isAgenda =
                                                                    dragItem?.kind ===
                                                                    "agenda";
                                                                const bg =
                                                                    dragItem?.color ||
                                                                    "#0066FF";

                                                                return (
                                                                    <div
                                                                        className="
                                                                            pointer-events-none absolute left-1 right-1 z-[80]
                                                                            overflow-hidden rounded-lg px-2 py-1
                                                                            shadow-lg ring-2 ring-white
                                                                            leading-tight
                                                                        "
                                                                        style={{
                                                                            top: `${
                                                                                (startUur -
                                                                                    DAG_START_UUR) *
                                                                                    PX_PER_UUR +
                                                                                DAG_PADDING_TOP
                                                                            }px`,
                                                                            height: `${Math.max(
                                                                                40,
                                                                                dragPreview.durationHours *
                                                                                    PX_PER_UUR
                                                                            )}px`,
                                                                            backgroundColor:
                                                                                bg,
                                                                            color: isAgenda
                                                                                ? "#0f172a"
                                                                                : "#ffffff",
                                                                        }}
                                                                    >
                                                                        <span className="text-[11px] font-bold tabular-nums leading-none block">
                                                                            {
                                                                                tijdLabel
                                                                            }
                                                                        </span>
                                                                        {dragItem?.title ? (
                                                                            <strong className="text-[12px] block truncate font-semibold mt-0.5">
                                                                                {
                                                                                    dragItem.title
                                                                                }
                                                                            </strong>
                                                                        ) : null}
                                                                        {dragItem?.subtitle ? (
                                                                            <span className="text-[10px] block truncate opacity-90">
                                                                                {
                                                                                    dragItem.subtitle
                                                                                }
                                                                            </span>
                                                                        ) : null}
                                                                    </div>
                                                                );
                                                            })()
                                                        ) : null}
                                      </div>

                                                    {onMovePlan || onSchedulePending || onCreateAgenda ? (
                                                        pendingSchedule && onSchedulePending && !verlofBezetHeleDag(verlof) ? (
                                                            <button
                                                                type="button"
                                                                title={`Inplannen: ${pendingSchedule.label}`}
                                                                onClick={() =>
                                                                    onSchedulePending({
                                                                        dateIso: iso,
                                                                        engineerId: user.id,
                                                                    })
                                                                }
                                                                className="
                                                                    group/plan flex items-center justify-center gap-1
                                                                    rounded-lg py-1.5 text-[11px] font-semibold
                                                                    text-white bg-[#0066FF] border border-[#0066FF]
                                                                    hover:bg-[#0052cc] transition
                                                                "
                                                            >
                                                                <span
                                                                    className="
                                                                        inline-flex h-4 w-4 items-center justify-center
                                                                        rounded-full bg-white/20 text-white
                                                                        text-[10px] font-bold leading-none
                                                                    "
                                                                >
                                                                    ✓
                                                                </span>
                                                                Hier inplannen
                                                            </button>
                                                        ) : onCreateAgenda ? (
                                                        <button
                                                            type="button"
                                                            title="Agenda-item of opdracht plannen"
                                                            onClick={(e) =>
                                                                onCreateAgenda({
                                                                    dateIso: iso,
                                                                    engineerId: user.id,
                                                                    x: e.clientX,
                                                                    y: e.clientY,
                                                                })
                                                            }
                                                            className="
                                                                group/plan flex items-center justify-center gap-1
                                                                rounded-lg py-1.5 text-[11px] font-medium
                                                                text-slate-400 bg-white border border-transparent
                                                                hover:border-[#0066FF]/30 hover:bg-[#e8f0ff]
                                                                hover:text-[#0066FF] transition
                                                            "
                                                        >
                                                            <span
                                                                className="
                                                                    inline-flex h-4 w-4 items-center justify-center
                                                                    rounded-full bg-slate-100 text-slate-500
                                                                    group-hover/plan:bg-[#0066FF] group-hover/plan:text-white
                                                                    text-[10px] font-bold leading-none transition
                                                                "
                                                            >
                                                                +
                                                            </span>
                                                            Plannen
                                                        </button>
                                                        ) : onMovePlan ? (
                                        <Link
                                                            href={`/workorders/new?date=${iso}&engineer=${user.id}`}
                                                            title="Opdracht inplannen voor deze monteur op deze dag"
                                            className="
                                                                group/plan flex items-center justify-center gap-1
                                                                rounded-lg py-1.5 text-[11px] font-medium
                                                                text-slate-400 bg-white border border-transparent
                                                                hover:border-[#0066FF]/30 hover:bg-[#e8f0ff]
                                                                hover:text-[#0066FF] transition
                                                            "
                                                        >
                                                            <span
                                                                className="
                                                                    inline-flex h-4 w-4 items-center justify-center
                                                                    rounded-full bg-slate-100 text-slate-500
                                                                    group-hover/plan:bg-[#0066FF] group-hover/plan:text-white
                                                                    text-[10px] font-bold leading-none transition
                                                                "
                                                            >
                                                                +
                                                            </span>
                                                            Plannen
                                        </Link>
                                                        ) : null
                                                    ) : null}
                                    </div>
                                            );
                                        })}
                                        </div>
                        </div>
                                );
                            })}
            </div>
                    </div>
                </div>
            )}

            {weekNavigation ? (
                <WeekNavBar navigation={weekNavigation} position="bottom" />
            ) : null}
        </section>
    );
}
