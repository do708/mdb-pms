"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
    STAFF_KIND_LABELS,
    STAFF_KINDS,
    type StaffKind,
} from "@/constants/staffKind";
import StagiaireDagenVelden from "@/components/users/StagiaireDagenVelden";

export default function NewUserPage() {
    const router = useRouter();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("engineer");
    const [staffKind, setStaffKind] = useState<StaffKind>("monteur");
    const [stagiaireUntil, setStagiaireUntil] = useState("");
    const [stagiaireDays, setStagiaireDays] = useState<number[]>([
        1, 2, 3, 4, 5,
    ]);
    const [gereedschapBeheer, setGereedschapBeheer] = useState(false);
    const [keurmeester, setKeurmeester] = useState(false);
    const [overzichtAlleAssets, setOverzichtAlleAssets] = useState(false);
    const [kenteken, setKenteken] = useState("");
    const [inPlanning, setInPlanning] = useState(false);
    const [saving, setSaving] = useState(false);

    async function createUser() {
        setSaving(true);

        try {
            const response = await fetch("/api/users", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name,
                    email,
                    password,
                    role,
                    staffKind:
                        role === "engineer" ? staffKind : "monteur",
                    stagiaireUntil:
                        role === "engineer" && staffKind === "stagiaire"
                            ? stagiaireUntil
                            : null,
                    stagiaireDays:
                        role === "engineer" && staffKind === "stagiaire"
                            ? stagiaireDays
                            : null,
                    gereedschapBeheer,
                    keurmeester,
                    overzichtAlleAssets,
                    kenteken,
                    inPlanning:
                        role === "engineer" ? true : inPlanning,
                }),
            });

            if (response.ok) {
                alert("Gebruiker aangemaakt");
                router.push("/users");
            } else {
                const data = await response.json().catch(() => ({}));
                alert(data.error || "Gebruiker aanmaken mislukt");
            }
        } catch (error) {
            console.error(error);
            alert("Fout bij aanmaken");
        } finally {
            setSaving(false);
        }
    }

    return (
        <main className="p-6 space-y-6 bg-gray-50 min-h-screen">
            <header>
                <h1 className="text-2xl font-bold">➕ Nieuwe gebruiker</h1>
                <p className="text-gray-500">
                    Medewerker toevoegen aan MDB Project Management Systeem
                </p>
            </header>

            <section className="bg-white border rounded-2xl p-6 space-y-4">
                <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Naam"
                    className="w-full border rounded-xl p-3"
                />

                <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="E-mail"
                    type="email"
                    className="w-full border rounded-xl p-3"
                />

                <input
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Wachtwoord"
                    type="password"
                    className="w-full border rounded-xl p-3"
                />

                <input
                    value={kenteken}
                    onChange={(e) => setKenteken(e.target.value)}
                    placeholder="Kenteken voertuig"
                    className="w-full border rounded-xl p-3"
                />

                <select
                    value={role}
                    onChange={(e) => {
                        const next = e.target.value;
                        setRole(next);
                        if (next === "engineer") setInPlanning(true);
                    }}
                    className="w-full border rounded-xl p-3"
                >
                    <option value="admin">👑 Admin</option>
                    <option value="office">🏢 Kantoor</option>
                    <option value="engineer">👷 Monteur</option>
                    <option value="magazijn">📦 Magazijn</option>
                </select>

                {role === "admin" || role === "office" ? (
                    <label className="flex items-start gap-2">
                        <input
                            type="checkbox"
                            className="mt-1"
                            checked={inPlanning}
                            onChange={(e) =>
                                setInPlanning(e.target.checked)
                            }
                        />
                        <span className="text-sm text-gray-700">
                            Zichtbaar en inplanbaar in de planning
                        </span>
                    </label>
                ) : null}

                {role === "engineer" ? (
                    <div className="space-y-3">
                        <div className="space-y-1">
                            <select
                                value={staffKind}
                                onChange={(e) =>
                                    setStaffKind(e.target.value as StaffKind)
                                }
                                className="w-full border rounded-xl p-3"
                            >
                                {STAFF_KINDS.map((kind) => (
                                    <option key={kind} value={kind}>
                                        {STAFF_KIND_LABELS[kind]}
                                    </option>
                                ))}
                            </select>
                            <p className="text-xs text-gray-400">
                                Inlener en stagiair tellen niet mee in de
                                bezettingsuren op de planning.
                            </p>
                        </div>
                        {staffKind === "stagiaire" ? (
                            <div className="space-y-3">
                            <label className="block space-y-1">
                                <span className="text-sm text-gray-600">
                                    Stage tot en met *
                                </span>
                                <input
                                    type="date"
                                    value={stagiaireUntil}
                                    onChange={(e) =>
                                        setStagiaireUntil(e.target.value)
                                    }
                                    className="w-full border rounded-xl p-3"
                                    required
                                />
                                <p className="text-xs text-gray-400">
                                    Tot deze datum zichtbaar en inplanbaar in
                                    de planning; daarna niet meer.
                                </p>
                            </label>
                            <StagiaireDagenVelden
                                days={stagiaireDays}
                                onChange={setStagiaireDays}
                            />
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {(role === "office" || role === "engineer" || role === "admin") ? (
                    <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
                        <legend className="px-1 text-sm font-semibold text-slate-700">
                            Gereedschap-rechten
                        </legend>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={gereedschapBeheer}
                                onChange={(e) =>
                                    setGereedschapBeheer(e.target.checked)
                                }
                            />
                            Gereedschap beheer
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={keurmeester}
                                onChange={(e) =>
                                    setKeurmeester(e.target.checked)
                                }
                            />
                            Keurmeester
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={overzichtAlleAssets}
                                onChange={(e) =>
                                    setOverzichtAlleAssets(e.target.checked)
                                }
                            />
                            Overzicht alle assets
                        </label>
                    </fieldset>
                ) : null}

                <button
                    onClick={createUser}
                    disabled={saving}
                    className="
                        w-full bg-[#d6007e] text-white
                        rounded-xl py-4 font-bold
                    "
                >
                    {saving ? "Opslaan..." : "➕ Gebruiker opslaan"}
                </button>
            </section>
        </main>
    );
}
