"use client";

import { useCallback, useEffect, useState } from "react";
import {
    OFFICE_NOTIFICATION_LABEL,
    OFFICE_NOTIFICATION_STYLE,
    type OfficeNotification,
} from "@/lib/officeNotificationTypes";
import { SpecListRow, SpecPanel } from "@/components/ui/SpecLayout";

export default function OfficeMeldingenPanel() {
    const [items, setItems] = useState<OfficeNotification[]>([]);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            const response = await fetch("/api/notifications", {
                cache: "no-store",
            });
            if (!response.ok) {
                return;
            }
            const data = await response.json();
            setItems(Array.isArray(data.items) ? data.items : []);
        } catch {
            // stil
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    async function onItemClick(item: OfficeNotification) {
        if (
            item.soort !== "niet_gereed" &&
            item.soort !== "opnieuw_inplannen"
        ) {
            return;
        }
        try {
            await fetch("/api/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: item.id }),
            });
            void load();
        } catch {
            // stil
        }
    }

    if (loading && items.length === 0) {
        return null;
    }

    if (items.length === 0) {
        return null;
    }

    return (
        <SpecPanel
            title={`Meldingen (${items.length})`}
            hint="Zelfde lijst als de bel rechtsboven: open aanvragen, formulieren, te laat, materiaal, niet gereed, planningsconflicten, vergeten projecturen en stagiairs."
            tone="amber"
        >
            <div className="space-y-2">
                {items.map((item) => (
                    <a
                        key={item.id}
                        href={item.href}
                        onClick={() => void onItemClick(item)}
                    >
                        <SpecListRow
                            className="
                                flex justify-between items-start gap-3
                                hover:bg-gray-50
                            "
                        >
                            <div className="min-w-0">
                                <span
                                    className={`
                                        inline-block text-[10px] font-semibold
                                        rounded-full px-2 py-0.5 mb-1
                                        ${OFFICE_NOTIFICATION_STYLE[item.soort]}
                                    `}
                                >
                                    {OFFICE_NOTIFICATION_LABEL[item.soort]}
                                </span>
                                <p className="font-semibold text-sm text-gray-900 truncate">
                                    {item.title}
                                </p>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {item.subtitle}
                                </p>
                            </div>
                        </SpecListRow>
                    </a>
                ))}
            </div>
        </SpecPanel>
    );
}
