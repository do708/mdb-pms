"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import WeekView from "@/components/planning/WeekView";
import { WorkorderStatusIconLegend } from "@/components/planning/PlanningStatusIcon";
import {
    compareStaffForPlanning,
    isSchedulableOnDay,
} from "@/constants/staffKind";
import {
    addAmsterdamCalendarDays,
    amsterdamLocalToDate,
    formatAmsterdamDateIso,
} from "@/lib/datetime/amsterdam";

function formatNlDate(d: Date, opts: Intl.DateTimeFormatOptions) {
    return d.toLocaleDateString("nl-NL", {
        timeZone: "Europe/Amsterdam",
        ...opts,
    });
}

/** Gisteren (Amsterdam), 12:00 — start van het 3-daags venster. */
function yesterdayNoon(now = new Date()) {
    const todayIso = formatAmsterdamDateIso(now);
    return addAmsterdamCalendarDays(
        amsterdamLocalToDate(todayIso, "12:00"),
        -1
    );
}

export default function RoosterPublicPage() {
    const params = useParams();
    const token = String(params.token || "");
    const [items, setItems] = useState<any[]>([]);
    const [leave, setLeave] = useState<any[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [allEngineers, setAllEngineers] = useState<
        {
            id: string;
            name: string | null;
            staffKind?: string;
            stagiaireUntil?: string | null;
            stagiaireDays?: unknown;
        }[]
    >([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [rangeStart, setRangeStart] = useState(() => yesterdayNoon());

    const dayIsos = useMemo(() => {
        return [0, 1, 2].map((i) =>
            formatAmsterdamDateIso(addAmsterdamCalendarDays(rangeStart, i))
        );
    }, [rangeStart]);

    const load = useCallback(async () => {
        if (!token) {
            setError("Deze planninglink is niet geldig.");
            setLoading(false);
            return;
        }
        try {
            const res = await fetch(`/api/rooster/${encodeURIComponent(token)}`, {
                cache: "no-store",
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "Laden mislukt");
                return;
            }
            setItems(data.workorders || []);
            setLeave(data.leave || []);
            setEvents(data.events || []);
            setAllEngineers(data.engineers || []);
            setError("");
        } catch {
            setError("Laden mislukt");
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        void load();
    }, [load]);

    const engineers = useMemo(
        () =>
            allEngineers
                .filter((e) =>
                    dayIsos.some((iso) =>
                        isSchedulableOnDay(
                            e.staffKind,
                            e.stagiaireUntil,
                            iso,
                            e.stagiaireDays
                        )
                    )
                )
                .sort(compareStaffForPlanning),
        [allEngineers, dayIsos]
    );

    function shiftDays(delta: number) {
        setRangeStart((prev) => addAmsterdamCalendarDays(prev, delta));
    }

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center text-slate-500">
                Planning laden…
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex min-h-screen items-center justify-center p-6">
                <p className="max-w-md text-center text-slate-600">
                    {error} Neem contact op met MDB Networks.
                </p>
            </div>
        );
    }

    const rangeEnd = addAmsterdamCalendarDays(rangeStart, 2);

    return (
        <div className="min-h-screen bg-slate-50">
            <div className="border-b bg-white px-3 py-3 sm:px-6">
                <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/images/MDB-Logo.png"
                        alt="MDB Networks"
                        className="h-8 w-auto object-contain"
                    />
                    <h1 className="text-lg font-bold text-slate-900">
                        Planning
                    </h1>
                    <WorkorderStatusIconLegend />
                </div>
            </div>
            <div className="mx-auto max-w-[1600px] p-2 sm:p-4">
                <WeekView
                    items={items}
                    leave={leave}
                    events={events}
                    engineers={engineers}
                    lockColumnsToEngineers
                    weekStart={rangeStart}
                    dayCount={3}
                    view="week"
                    readOnly
                    showStatusIcons
                    weekNavigation={{
                        rangeLabel: `${formatNlDate(rangeStart, {
                            weekday: "short",
                            day: "numeric",
                            month: "long",
                        })} – ${formatNlDate(rangeEnd, {
                            weekday: "short",
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                        })}`,
                        onPrevious: () => shiftDays(-1),
                        onNext: () => shiftDays(1),
                        onToday: () => setRangeStart(yesterdayNoon()),
                    }}
                />
            </div>
        </div>
    );
}
