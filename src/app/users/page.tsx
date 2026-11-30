"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import DeleteButton from "@/components/DeleteButton";
import Link from "next/link";
import { canAccessAdmin, canAccessOffice } from "@/lib/auth/checkRole";
import {
    PageHeader,
    PageShell,
    SpecListRow,
    SpecPageCard,
} from "@/components/ui/SpecLayout";
import {
    STAFF_KIND_LABELS,
    parseStaffKind,
} from "@/constants/staffKind";
import { USER_ROLE_LABELS } from "@/lib/auth/checkRole";

interface User {
    id: string;
    name: string | null;
    email: string;
    role: string;
    staffKind?: string;
    active: boolean;
    gereedschapBeheer?: boolean;
    keurmeester?: boolean;
    overzichtAlleAssets?: boolean;
    kenteken?: string | null;
}

export default function UsersPage() {
    const { data: session, status } = useSession();

    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    async function load() {
        setLoadError("");
        try {
            const response = await fetch("/api/users");
            const data = await response.json().catch(() => null);

            if (!response.ok || !Array.isArray(data)) {
                setUsers([]);
                setLoadError(
                    data &&
                        typeof data === "object" &&
                        "error" in data &&
                        typeof (data as { error: unknown }).error === "string"
                        ? (data as { error: string }).error
                        : "Gebruikers laden mislukt"
                );
                return;
            }

            setUsers(data);
        } catch {
            setUsers([]);
            setLoadError("Gebruikers laden mislukt");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        load();
    }, []);

    const userRole = session?.user?.role ?? "";

    if (status === "loading" || loading) {
        return (
            <PageShell>
                <p className="text-sm text-gray-500">Gebruikers laden...</p>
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

    const isAdmin = canAccessAdmin(userRole);

    return (
        <PageShell>
            <div>
                <PageHeader
                    title="Gebruikers"
                    actions={
                        isAdmin ? (
                        <Link
                            href="/users/new"
                            className="
                                bg-[#d6007e] text-white
                                px-5 py-3 rounded-xl font-semibold
                            "
                        >
                            + Nieuwe gebruiker
                        </Link>
                        ) : undefined
                    }
                />
                <p className="mt-1 text-sm text-gray-500">
                    {users.length}{" "}
                    {users.length === 1 ? "gebruiker" : "gebruikers"}
                </p>
            </div>

            <SpecPageCard>
                {loadError ? (
                    <p className="text-sm text-red-600">{loadError}</p>
                ) : users.length === 0 ? (
                    <p className="text-sm text-gray-500">
                        Nog geen gebruikers.
                    </p>
                ) : (
                    <div className="space-y-2">
                        {users.map((user) => (
                            <SpecListRow
                                key={user.id}
                                className="
                                    flex flex-col gap-3
                                    sm:flex-row sm:items-center
                                    sm:justify-between
                                "
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-bold text-sm text-gray-900">
                                            {user.name || "Geen naam"}
                                        </span>

                                        <span className="text-xs bg-gray-100 text-gray-600 rounded-full px-2 py-0.5">
                                            {USER_ROLE_LABELS[
                                                user.role as keyof typeof USER_ROLE_LABELS
                                            ] ?? user.role}
                                        </span>

                                        {user.role === "engineer" &&
                                        parseStaffKind(user.staffKind) !==
                                            "monteur" ? (
                                            <span className="text-xs bg-amber-100 text-amber-800 rounded-full px-2 py-0.5">
                                                {
                                                    STAFF_KIND_LABELS[
                                                        parseStaffKind(
                                                            user.staffKind
                                                        )
                                                    ]
                                                }
                                            </span>
                                        ) : null}

                                        {!user.active && (
                                            <span className="text-xs bg-red-100 text-red-700 rounded-full px-2 py-0.5">
                                                Uitgeschakeld
                                            </span>
                                        )}

                                        {user.gereedschapBeheer ? (
                                            <span className="text-xs bg-sky-100 text-sky-800 rounded-full px-2 py-0.5">
                                                Gereedschap beheer
                                            </span>
                                        ) : null}
                                        {user.keurmeester ? (
                                            <span className="text-xs bg-emerald-100 text-emerald-800 rounded-full px-2 py-0.5">
                                                Keurmeester
                                            </span>
                                        ) : null}
                                        {user.overzichtAlleAssets ? (
                                            <span className="text-xs bg-violet-100 text-violet-800 rounded-full px-2 py-0.5">
                                                Asset-overzicht
                                            </span>
                                        ) : null}
                                    </div>

                                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                                        {user.email}
                                    </p>
                                    {user.kenteken ? (
                                        <span className="mt-1 inline-flex text-xs font-semibold bg-amber-300 text-slate-900 rounded-md px-2 py-0.5">
                                            {user.kenteken}
                                        </span>
                                    ) : null}
                                </div>

                                <div className="flex flex-wrap gap-2 items-center shrink-0">
                                    <Link
                                        href={`/users/${user.id}/edit`}
                                        className="
                                            border border-gray-200
                                            rounded-lg px-3 py-1.5
                                            text-sm text-gray-700
                                            hover:bg-gray-50
                                        "
                                    >
                                        {isAdmin ? "Wijzigen" : "Wachtwoord"}
                                    </Link>

                                    {isAdmin && session?.user?.id !== user.id && (
                                        <DeleteButton
                                            url={`/api/users/${user.id}`}
                                            label={`gebruiker ${user.name || user.email}`}
                                            onDeleted={load}
                                            compact
                                        />
                                    )}
                                </div>
                            </SpecListRow>
                        ))}
                    </div>
                )}
            </SpecPageCard>
        </PageShell>
    );
}
