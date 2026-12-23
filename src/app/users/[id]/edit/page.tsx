"use client";

import { useEffect, useState } from "react";

import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import {
    STAFF_KIND_LABELS,
    STAFF_KINDS,
    parseStaffKind,
    parseStagiaireDays,
    type StaffKind,
} from "@/constants/staffKind";
import StagiaireDagenVelden from "@/components/users/StagiaireDagenVelden";
import { canAccessAdmin } from "@/lib/auth/checkRole";
import UserDocumentsPanel from "@/components/users/UserDocumentsPanel";
import AfwezigheidPanel from "@/components/ziekte/AfwezigheidPanel";



export default function EditUserPage(){


    const router =
        useRouter();

    const { data: session } = useSession();
    const isAdmin = canAccessAdmin(session?.user?.role ?? "");


    const params =
        useParams();


    const id =
        params.id as string;




    const [name,setName] =
        useState("");


    const [email,setEmail] =
        useState("");


    const [password,setPassword] =
        useState("");


    const [role,setRole] =
        useState("engineer");

    const [staffKind,setStaffKind] =
        useState<StaffKind>("monteur");

    const [stagiaireUntil,setStagiaireUntil] =
        useState("");

    const [stagiaireDays, setStagiaireDays] =
        useState<number[]>([1, 2, 3, 4, 5]);


    const [active,setActive] =
        useState(true);

    const [gereedschapBeheer, setGereedschapBeheer] =
        useState(false);

    const [keurmeester, setKeurmeester] =
        useState(false);

    const [overzichtAlleAssets, setOverzichtAlleAssets] =
        useState(false);

    const [kenteken, setKenteken] =
        useState("");

    const [inPlanning, setInPlanning] =
        useState(false);


    const [loading,setLoading] =
        useState(true);


    const [saving,setSaving] =
        useState(false);


    const [error,setError] =
        useState("");




    useEffect(()=>{


        async function load(){


            const response =
                await fetch(
                    `/api/users/${id}`
                );


            if(response.ok){


                const user =
                    await response.json();


                setName(user.name ?? "");

                setEmail(user.email ?? "");

                setRole(user.role ?? "engineer");

                setStaffKind(parseStaffKind(user.staffKind));

                setStagiaireUntil(
                    user.stagiaireUntil
                        ? String(user.stagiaireUntil).slice(0, 10)
                        : ""
                );

                setStagiaireDays(parseStagiaireDays(user.stagiaireDays));

                setActive(user.active ?? true);

                setGereedschapBeheer(Boolean(user.gereedschapBeheer));

                setKeurmeester(Boolean(user.keurmeester));

                setOverzichtAlleAssets(Boolean(user.overzichtAlleAssets));

                setKenteken(user.kenteken ?? "");

                setInPlanning(
                    user.role === "engineer"
                        ? true
                        : Boolean(user.inPlanning)
                );


            } else {


                setError("Gebruiker niet gevonden");


            }


            setLoading(false);


        }


        load();


    },[id]);




    async function save(){


        setError("");

        setSaving(true);


        try {


            const response =
                await fetch(

                    `/api/users/${id}`,

                    {

                        method:"PUT",

                        headers:{
                            "Content-Type":"application/json"
                        },

                        body:JSON.stringify(
                            isAdmin
                                ? {

                            name,

                            email,

                            role,

                            staffKind:
                                role === "engineer"
                                    ? staffKind
                                    : "monteur",

                            stagiaireUntil:
                                role === "engineer"
                                && staffKind === "stagiaire"
                                    ? stagiaireUntil
                                    : null,

                            stagiaireDays:
                                role === "engineer"
                                && staffKind === "stagiaire"
                                    ? stagiaireDays
                                    : null,

                            active,

                            gereedschapBeheer,

                            keurmeester,

                            overzichtAlleAssets,

                            kenteken,

                            inPlanning:
                                role === "engineer" ? true : inPlanning,

                            // Alleen meesturen als er een nieuw wachtwoord is
                            ...(
                                password
                                ?
                                { password }
                                :
                                {}
                            )

                                }
                                : { password }
                        )

                    }

                );


            if(response.ok){


                router.push("/users");


            } else {


                const data =
                    await response
                    .json()
                    .catch(()=>({}));


                setError(
                    data.error ??
                    "Opslaan mislukt"
                );


            }


        } finally {

            setSaving(false);

        }


    }




    if(loading){

        return (

            <main className="p-6">

                Gebruiker laden...

            </main>

        );

    }




    return (

        <main className="
            p-4
            sm:p-6
            space-y-6
            max-w-lg
            md:max-w-3xl
        ">


            <header>

                    <h1 className="
                    text-2xl
                    font-bold
                ">

                    {isAdmin ? "Gebruiker wijzigen" : "Wachtwoord wijzigen"}

                </h1>

            </header>




            {
                error && (

                    <p className="
                        bg-red-100
                        border
                        border-red-300
                        text-red-700
                        rounded-xl
                        p-3
                    ">

                        {error}

                    </p>

                )
            }




            <section className="
                bg-white
                border
                rounded-2xl
                p-5
                space-y-4
            ">


                <label className="block">

                    <span className="text-sm text-gray-600">

                        Naam

                    </span>

                    <input

                        value={name}

                        onChange={(e)=>
                            setName(e.target.value)
                        }

                        disabled={!isAdmin}

                        className="
                            w-full
                            border
                            rounded-xl
                            p-3
                            mt-1
                            disabled:bg-gray-50
                            disabled:text-gray-500
                        "

                    />

                </label>


                <label className="block">

                    <span className="text-sm text-gray-600">

                        Kenteken voertuig

                    </span>

                    <input

                        value={kenteken}

                        onChange={(e)=>
                            setKenteken(e.target.value)
                        }

                        disabled={!isAdmin}

                        placeholder="Bijv. VKB-01-K"

                        className="
                            w-full
                            border
                            rounded-xl
                            p-3
                            mt-1
                            disabled:bg-gray-50
                            disabled:text-gray-500
                        "

                    />

                </label>


                <label className="block">

                    <span className="text-sm text-gray-600">

                        E-mail

                    </span>

                    <input

                        value={email}

                        onChange={(e)=>
                            setEmail(e.target.value)
                        }

                        type="email"

                        disabled={!isAdmin}

                        className="
                            w-full
                            border
                            rounded-xl
                            p-3
                            mt-1
                            disabled:bg-gray-50
                            disabled:text-gray-500
                        "

                    />

                </label>


                <label className="block">

                    <span className="text-sm text-gray-600">

                        Nieuw wachtwoord

                    </span>

                    <input

                        value={password}

                        onChange={(e)=>
                            setPassword(e.target.value)
                        }

                        type="password"

                        placeholder="Laat leeg om ongewijzigd te laten"

                        disabled={!isAdmin && role === "admin"}

                        className="
                            w-full
                            border
                            rounded-xl
                            p-3
                            mt-1
                            disabled:bg-gray-50
                        "

                    />

                    <span className="text-xs text-gray-400">

                        {!isAdmin && role === "admin"
                            ? "Kantoor mag geen admin-wachtwoord wijzigen."
                            : isAdmin
                            ? "Vul alleen in als het wachtwoord gereset moet worden (minimaal 8 tekens)."
                            : "Nieuw wachtwoord, minimaal 8 tekens."}

                    </span>

                </label>

                {isAdmin ? (
                <>
                <label className="block">

                    <span className="text-sm text-gray-600">

                        Rol / functie

                    </span>

                    <select

                        value={role}

                        onChange={(e)=> {
                            const next = e.target.value;
                            setRole(next);
                            if (next === "engineer") setInPlanning(true);
                        }}

                        className="
                            w-full
                            border
                            rounded-xl
                            p-3
                            mt-1
                            bg-white
                        "

                    >

                        <option value="admin">

                            👑 Admin

                        </option>

                        <option value="office">

                            🏢 Kantoor

                        </option>

                        <option value="engineer">

                            👷 Monteur

                        </option>

                        <option value="magazijn">

                            📦 Magazijn

                        </option>

                    </select>

                </label>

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
                        <span>
                            <span className="text-sm text-gray-700">
                                Zichtbaar en inplanbaar in de planning
                            </span>
                            <span className="block text-xs text-gray-400">
                                Voor o.a. Dominic en Michel: admin-rechten
                                én een eigen kolom in de weekplanning.
                            </span>
                        </span>
                    </label>
                ) : null}

                {role === "engineer" ? (
                    <>
                    <label className="block">
                        <span className="text-sm text-gray-600">
                            Type monteur
                        </span>
                        <select
                            value={staffKind}
                            onChange={(e) =>
                                setStaffKind(e.target.value as StaffKind)
                            }
                            className="
                                w-full
                                border
                                rounded-xl
                                p-3
                                mt-1
                                bg-white
                            "
                        >
                            {STAFF_KINDS.map((kind) => (
                                <option key={kind} value={kind}>
                                    {STAFF_KIND_LABELS[kind]}
                                </option>
                            ))}
                        </select>
                        <span className="block text-xs text-gray-400 mt-1">
                            Inlener en stagiair tellen niet mee in de
                            bezettingsuren op de planning.
                        </span>
                    </label>
                    {staffKind === "stagiaire" ? (
                        <div className="space-y-3">
                        <label className="block">
                            <span className="text-sm text-gray-600">
                                Stage tot en met *
                            </span>
                            <input
                                type="date"
                                value={stagiaireUntil}
                                onChange={(e) =>
                                    setStagiaireUntil(e.target.value)
                                }
                                className="
                                    w-full
                                    border
                                    rounded-xl
                                    p-3
                                    mt-1
                                    bg-white
                                "
                                required
                            />
                            <span className="block text-xs text-gray-400 mt-1">
                                Tot deze datum zichtbaar en inplanbaar in de
                                planning; daarna niet meer.
                            </span>
                        </label>
                        <StagiaireDagenVelden
                            days={stagiaireDays}
                            onChange={setStagiaireDays}
                        />
                        </div>
                    ) : null}
                    </>
                ) : null}


                <label className="flex flex-col gap-1">

                    <span className="flex items-center gap-2">

                    <input

                        type="checkbox"

                        checked={active}

                        onChange={(e)=>
                            setActive(e.target.checked)
                        }

                    />

                    <span className="text-sm text-gray-600">

                        Actief (kan inloggen)

                    </span>

                    </span>

                    <span className="text-xs text-gray-400 pl-6">
                        Uitvinken blokkeert alleen inloggen; de persoon
                        blijft in de planning.
                    </span>

                </label>

                {(role === "office" || role === "engineer" || role === "admin") ? (
                    <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
                        <legend className="px-1 text-sm font-semibold text-slate-700">
                            Gereedschap-rechten
                        </legend>
                        <p className="text-xs text-gray-400">
                            Capability-flags (niet hard-coded): beheer +
                            keurmeester voor toevoegen/keuren; overzicht voor
                            volledig register met filters.
                        </p>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={gereedschapBeheer}
                                onChange={(e) =>
                                    setGereedschapBeheer(e.target.checked)
                                }
                            />
                            Gereedschap beheer (register / QR / archiveren)
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={keurmeester}
                                onChange={(e) =>
                                    setKeurmeester(e.target.checked)
                                }
                            />
                            Keurmeester (keuringen uitvoeren)
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={overzichtAlleAssets}
                                onChange={(e) =>
                                    setOverzichtAlleAssets(e.target.checked)
                                }
                            />
                            Overzicht alle assets (filters naam / bus / kantoor)
                        </label>
                    </fieldset>
                ) : null}
                </>
                ) : null}

            </section>

            {isAdmin || session?.user?.role === "office" ? (
                <AfwezigheidPanel
                    userId={id}
                    userName={name}
                    canEdit
                />
            ) : null}

            {isAdmin || session?.user?.role === "office" ? (
                <UserDocumentsPanel
                    userId={id}
                    canEdit={isAdmin || session?.user?.role === "office"}
                />
            ) : null}

            <div className="
                flex
                flex-wrap
                gap-3
            ">

                <button

                    onClick={save}

                    disabled={saving}

                    className="
                        bg-black
                        text-white
                        rounded-xl
                        px-5
                        py-3
                        font-bold
                        disabled:opacity-50
                    "

                >

                    {saving
                        ? "Bezig..."
                        : isAdmin
                          ? "Opslaan"
                          : "Wachtwoord opslaan"}

                </button>


                <button

                    onClick={()=>router.push("/users")}

                    className="
                        border
                        rounded-xl
                        px-5
                        py-3
                    "

                >

                    Annuleren

                </button>

            </div>


        </main>

    );

}
