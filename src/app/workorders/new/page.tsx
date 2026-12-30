"use client";

import { Suspense, useEffect, useMemo, useState } from "react";

import { useRouter, useSearchParams } from "next/navigation";

import { useSession } from "next-auth/react";
import { filterEngineersForDay } from "@/constants/staffKind";
import { setPendingSchedule } from "@/lib/planning/pendingSchedule";
import WerkInstructieVeld from "@/components/workorders/WerkInstructieVeld";
import OpleverModulesPicker from "@/components/workorders/OpleverModulesPicker";
import type { OpleverModule } from "@/lib/workorders/opleverModules";
import { ontbrekendeVerplichteLocatieVelden, splitStreetAddress } from "@/lib/workorders/address";
import { ontbrekendeKlantWerkzaamheden } from "@/lib/aanvraag/klantWerkzaamheden";





interface Customer {

    id:string;

    name:string;

}



interface Engineer {

    id:string;

    name:string | null;

    staffKind?:string | null;

    stagiaireUntil?:string | Date | null;

}



function NewWorkorderInner(){


    const router =
        useRouter();


    const { data:session } =
        useSession();

    const isEngineer =
        session?.user?.role === "engineer";








    const [customers,setCustomers] =
        useState<Customer[]>([]);


    const [engineers,setEngineers] =
        useState<Engineer[]>([]);


    const [title,setTitle] =
        useState("");


    const [description,setDescription] =
        useState("");


    // Werkinstructie voor de monteur (komt NIET in de klant-mail).
    const [werkInstructie,setWerkInstructie] =
        useState("");

    const [opdrachtnummerOpdrachtgever,setOpdrachtnummerOpdrachtgever] =
        useState("");


    const [pendingFiles,setPendingFiles] =
        useState<File[]>([]);


    const [customerId,setCustomerId] =
        useState("");


    // Adresvelden gelijk aan Aanvraag Service- en Installatiewerkzaamheden
    const [straatHuisnummer,setStraatHuisnummer] =
        useState("");

    const [postcode,setPostcode] =
        useState("");

    const [city,setCity] =
        useState("");


    // Contactgegevens voor de afspraakmail (mogen leeg blijven).
    const [contactPersoon,setContactPersoon] =
        useState("");

    const [contactEmail,setContactEmail] =
        useState("");

    const [contactPhone,setContactPhone] =
        useState("");


    const [selectedModules,setSelectedModules] =
        useState<OpleverModule[]>([]);


    const searchParams =
        useSearchParams();


    // plannedDate is altijd gevuld (default vandaag). Of we vanaf
    // planning komen, blijkt alleen uit de querystring.
    const cameFromPlanning =
        Boolean(
            searchParams.get("date")
            ||
            searchParams.get("engineer")
        );


    const [assignedUserId,setAssignedUserId] =
        useState(searchParams.get("engineer") ?? "");


    const [extraEngineerIds,setExtraEngineerIds] =
        useState<string[]>([]);


    function addExtraEngineer(){
        setExtraEngineerIds((prev)=>
            prev.includes("")
            ?
            prev
            :
            [...prev, ""]
        );
    }


    function setExtraEngineerAt(index:number, id:string){
        setExtraEngineerIds((prev)=>{
            const next = [...prev];
            next[index] = id;
            return next;
        });
    }


    function removeExtraEngineer(index:number){
        setExtraEngineerIds((prev)=>
            prev.filter((_, i)=>i !== index)
        );
    }


    const [plannedDate,setPlannedDate] =
        useState(()=>{
            const fromQuery =
                searchParams.get("date");
            if(fromQuery){
                return fromQuery;
            }
            // Standaard: vandaag (zo staat het huidige jaar al ingevuld)
            const now = new Date();
            const y = now.getFullYear();
            const m = String(now.getMonth() + 1).padStart(2,"0");
            const d = String(now.getDate()).padStart(2,"0");
            return `${y}-${m}-${d}`;
        });


    const [startTime,setStartTime] =
        useState("");


    const [endTime,setEndTime] =
        useState("");


    const [multiDay,setMultiDay] =
        useState(false);


    const [endDate,setEndDate] =
        useState("");




    const [saving,setSaving] =
        useState(false);


    const [error,setError] =
        useState("");




    useEffect(()=>{


        async function load(){


            const customersResponse =
                await fetch("/api/customers");


            const customersData =
                await customersResponse.json();


            setCustomers(
                Array.isArray(customersData)
                ?
                customersData
                :
                []
            );








            const engineersResponse =
                await fetch("/api/engineers");


            const engineersData =
                await engineersResponse.json();


            setEngineers(
                Array.isArray(engineersData)
                ?
                engineersData
                :
                []
            );


        }


        load();


    },[]);


    useEffect(()=>{

        if(!isEngineer || !session?.user?.id){
            return;
        }

        setAssignedUserId((prev)=>prev || session.user.id);

    },[isEngineer, session?.user?.id]);


    const boekbareMonteurs =
        useMemo(
            ()=>filterEngineersForDay(engineers, plannedDate),
            [engineers, plannedDate]
        );




    async function save(
        options?:{ goToPlanning?:boolean }
    ){


        setError("");


        const { straat, huisnummer } =
            splitStreetAddress(straatHuisnummer);

        const locatieFout = ontbrekendeVerplichteLocatieVelden({
            customerId,
            title,
            straat,
            huisnummer,
            city,
            contactPersoon,
        });

        if(locatieFout){

            setError(locatieFout);

            window.scrollTo({ top:0, behavior:"smooth" });

            return;

        }

        if(!isEngineer){
            const werkzaamhedenFout =
                ontbrekendeKlantWerkzaamheden(description);
            if(werkzaamhedenFout){
                setError(werkzaamhedenFout);
                window.scrollTo({ top:0, behavior:"smooth" });
                return;
            }
        }


        if(isEngineer && !plannedDate){

            setError("Kies een datum");

            window.scrollTo({ top:0, behavior:"smooth" });

            return;

        }


        // Bij inplannen via planning: geen losse datum/tijd hier valideren.
        if(
            !options?.goToPlanning
            &&
            plannedDate &&
            startTime &&
            endTime &&
            endTime <= startTime
        ){

            setError("De eindtijd moet ná de begintijd liggen");

            window.scrollTo({ top:0, behavior:"smooth" });

            return;

        }


        setSaving(true);


        try {


            const response =
                await fetch(

                    "/api/workorders",

                    {

                        method:"POST",

                        headers:{
                            "Content-Type":
                            "application/json"
                        },

                        body:JSON.stringify({

                            title,

                            description,

                            werkInstructie,

                            opdrachtnummerOpdrachtgever:
                                opdrachtnummerOpdrachtgever.trim() || null,

                            customerId,

                            straat,

                            huisnummer,

                            postcode,

                            location:
                                [straat, huisnummer]
                                    .filter(Boolean)
                                    .join(" ")
                                    .trim()
                                || null,

                            city,

                            contactPersoon,

                            contactEmail,

                            contactPhone,

                            assignedUserId:
                                options?.goToPlanning
                                ? ""
                                : isEngineer
                                ? (session?.user?.id || assignedUserId)
                                : assignedUserId,

                            extraEngineerIds:
                                options?.goToPlanning
                                ? []
                                : extraEngineerIds.filter(Boolean),

                            plannedDate:
                                options?.goToPlanning
                                ? null
                                :
                                multiDay
                                ?
                                // Meerdaagse klus: automatisch 09:00 op de eerste dag
                                `${plannedDate}T09:00`
                                :
                                plannedDate && startTime
                                ?
                                `${plannedDate}T${startTime}`
                                :
                                plannedDate,

                            plannedEndDate:
                                options?.goToPlanning
                                ? null
                                :
                                multiDay && endDate
                                ?
                                // Meerdaagse klus: automatisch tot 16:00 op de laatste dag
                                `${endDate}T16:00`
                                :
                                plannedDate && endTime
                                ?
                                `${plannedDate}T${endTime}`
                                :
                                null,

                            opleverModules:
                                selectedModules,

                            status:
                                isEngineer
                                ?
                                "ingepland"
                                :
                                "ontvangen"

                        })

                    }

                );


            if(response.ok){


                const created =
                    await response.json();


                // Eventueel meegegeven bijlagen nu koppelen aan de nieuwe werkbon
                for(const file of pendingFiles){

                    const fileBody =
                        new FormData();

                    fileBody.append("file",file);

                    fileBody.append("workorderId",created.id);

                    await fetch(
                        "/api/documents",
                        {
                            method:"POST",
                            body:fileBody
                        }
                    );

                }


                if(options?.goToPlanning){
                    const customerName =
                        customers.find((c)=>c.id === customerId)?.name
                        || "";
                    const label =
                        [customerName, title].filter(Boolean).join(" · ")
                        || title
                        || "Klus";

                    setPendingSchedule({
                        workorderId:created.id,
                        label,
                    });

                    router.push("/planning");
                    return;
                }


                // Vanuit planning: terug zodat de klus in de week zichtbaar is.
                if(cameFromPlanning){
                    const dateQuery =
                        plannedDate
                        ?
                        `?date=${plannedDate}`
                        :
                        "";
                    router.push(`/planning${dateQuery}`);
                    return;
                }


                // Iedereen komt na het aanmaken op de uitvoerpagina.
                router.push(
                    `/engineer/workorders/${created.id}`
                );


            } else {

                const data =
                    await response.json().catch(()=>null);

                setError(
                    typeof data?.error === "string" && data.error.trim()
                    ? data.error
                    : "Opdracht aanmaken mislukt"
                );

                window.scrollTo({ top:0, behavior:"smooth" });


            }


        } finally {

            setSaving(false);

        }


    }




    return (

        <main className="
            p-6
            space-y-6
            max-w-4xl
        ">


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
                rounded-2xl
                border
                p-5
                space-y-3
            ">


                <div className="
                    rounded-xl border border-gray-200
                    bg-white p-3 space-y-3
                ">

                    <h2 className="font-semibold text-sm text-gray-800">
                        Gegevens locatie &amp; contactpersoon
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">

                        <label className="min-w-0 block sm:col-span-2">
                            <span className="text-xs text-gray-500">
                                Opdrachtgever{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <select
                                value={customerId}
                                onChange={(e)=>
                                    setCustomerId(e.target.value)
                                }
                                required
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm bg-white
                                    text-gray-900
                                "
                            >
                                <option value="">
                                    Kies opdrachtgever
                                </option>
                                {
                                    customers.map(customer=>(
                                        <option
                                            key={customer.id}
                                            value={customer.id}
                                        >
                                            {customer.name}
                                        </option>
                                    ))
                                }
                            </select>
                        </label>

                        <label className="min-w-0 block sm:col-span-2">
                            <span className="text-xs text-gray-500">
                                Locatie / filiaalnaam{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <input
                                value={title}
                                onChange={(e)=>setTitle(e.target.value)}
                                placeholder="Bijv. Filiaal Almere Centrum"
                                required
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                    placeholder:text-gray-400
                                "
                            />
                        </label>

                        <label className="min-w-0 block sm:col-span-2">
                            <span className="text-xs text-gray-500">
                                Straat en huisnummer
                            </span>
                            <input
                                value={straatHuisnummer}
                                onChange={(e)=>setStraatHuisnummer(e.target.value)}
                                placeholder="Bijv. Kerkstraat 12"
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                    placeholder:text-gray-400
                                "
                            />
                        </label>

                        <label className="min-w-0 block">
                            <span className="text-xs text-gray-500">
                                Postcode
                            </span>
                            <input
                                value={postcode}
                                onChange={(e)=>setPostcode(e.target.value)}
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                "
                            />
                        </label>

                        <label className="min-w-0 block">
                            <span className="text-xs text-gray-500">
                                Plaats
                            </span>
                            <input
                                value={city}
                                onChange={(e)=>setCity(e.target.value)}
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                "
                            />
                        </label>

                        <label className="min-w-0 block sm:col-span-2">
                            <span className="text-xs text-gray-500">
                                Contactpersoon op locatie{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <input
                                value={contactPersoon}
                                onChange={(e)=>setContactPersoon(e.target.value)}
                                placeholder="Naam contactpersoon op locatie"
                                required
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                    placeholder:text-gray-400
                                "
                            />
                        </label>

                        <label className="min-w-0 block">
                            <span className="text-xs text-gray-500">
                                E-mailadres
                            </span>
                            <input
                                type="email"
                                value={contactEmail}
                                onChange={(e)=>setContactEmail(e.target.value)}
                                placeholder="naam@bedrijf.nl"
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                    placeholder:text-gray-400
                                "
                            />
                        </label>

                        <label className="min-w-0 block">
                            <span className="text-xs text-gray-500">
                                Telefoonnummer
                            </span>
                            <input
                                value={contactPhone}
                                onChange={(e)=>setContactPhone(e.target.value)}
                                placeholder="06 ..."
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                    placeholder:text-gray-400
                                "
                            />
                        </label>

                        <label className="min-w-0 block sm:col-span-2">
                            <span className="text-xs text-gray-500">
                                Opdrachtnummer opdrachtgever
                            </span>
                            <input
                                value={opdrachtnummerOpdrachtgever}
                                onChange={(e)=>
                                    setOpdrachtnummerOpdrachtgever(e.target.value)
                                }
                                placeholder="Optioneel referentienummer van de klant"
                                className="
                                    mt-0.5 w-full border border-gray-200
                                    rounded-lg p-2.5 text-sm text-gray-900
                                    placeholder:text-gray-400
                                "
                            />
                        </label>

                    </div>

                </div>



                {
                    isEngineer && (
                        <div className="
                            rounded-xl border border-gray-200
                            bg-slate-50 p-3 space-y-3
                            min-w-0
                        ">
                            <div>
                                <h2 className="font-semibold text-sm text-gray-800">
                                    Datum en monteur
                                </h2>
                                <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                                    Standaard jijzelf. Extra monteurs voeg je erbij met +.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <label className="min-w-0 block">
                                    <span className="text-xs text-gray-500">
                                        Datum
                                    </span>
                                    <input
                                        type="date"
                                        value={plannedDate}
                                        onChange={(e)=>
                                            setPlannedDate(e.target.value)
                                        }
                                        className="
                                            mt-0.5 w-full border border-gray-200
                                            rounded-lg p-2.5 text-sm bg-white
                                            text-gray-900
                                        "
                                    />
                                </label>

                                <label className="min-w-0 block">
                                    <span className="text-xs text-gray-500">
                                        Monteur
                                    </span>
                                    <input
                                        readOnly
                                        value={
                                            session?.user?.name
                                            ||
                                            engineers.find((e)=>e.id === assignedUserId)?.name
                                            ||
                                            "Jijzelf"
                                        }
                                        className="
                                            mt-0.5 w-full border border-gray-200
                                            rounded-lg p-2.5 text-sm bg-gray-50
                                            text-gray-900
                                        "
                                    />
                                </label>
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs text-gray-500">
                                        Extra monteurs (optioneel)
                                    </span>
                                    <button
                                        type="button"
                                        onClick={addExtraEngineer}
                                        className="
                                            text-xs font-medium text-[#0066FF]
                                            hover:underline
                                        "
                                    >
                                        + Extra monteur
                                    </button>
                                </div>
                                {
                                    extraEngineerIds.map((extraId, index)=>(
                                        <div
                                            key={index}
                                            className="flex items-center gap-1.5"
                                        >
                                            <select
                                                value={extraId}
                                                onChange={(e)=>
                                                    setExtraEngineerAt(
                                                        index,
                                                        e.target.value
                                                    )
                                                }
                                                className="
                                                    min-w-0 flex-1 border border-gray-200
                                                    rounded-lg p-2.5 text-sm bg-white
                                                    text-gray-900
                                                "
                                            >
                                                <option value="">
                                                    Kies extra monteur
                                                </option>
                                                {
                                                    boekbareMonteurs
                                                    .filter((engineer)=>
                                                        engineer.id !== assignedUserId
                                                        &&
                                                        (
                                                            engineer.id === extraId
                                                            ||
                                                            !extraEngineerIds.includes(
                                                                engineer.id
                                                            )
                                                        )
                                                    )
                                                    .map((engineer)=>(
                                                        <option
                                                            key={engineer.id}
                                                            value={engineer.id}
                                                        >
                                                            {engineer.name}
                                                        </option>
                                                    ))
                                                }
                                            </select>
                                            <button
                                                type="button"
                                                title="Extra monteur verwijderen"
                                                onClick={()=>
                                                    removeExtraEngineer(index)
                                                }
                                                className="
                                                    shrink-0 h-[42px] w-[42px]
                                                    inline-flex items-center justify-center
                                                    rounded-lg border border-gray-200
                                                    bg-white text-lg leading-none
                                                    text-slate-500
                                                    hover:border-red-200
                                                    hover:bg-red-50
                                                    hover:text-red-600
                                                "
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                    )
                }


                {
                    !isEngineer && (
                <div className="
                    rounded-xl border border-gray-200
                    bg-white p-3 space-y-2
                ">
                    <h2 className="font-semibold text-sm text-gray-800">
                        Werkzaamheden (voor de klant){" "}
                        <span className="text-red-500">*</span>
                    </h2>
                    <p className="text-xs text-gray-500 leading-snug">
                        Deze tekst komt in de afspraakmail naar de klant
                        en op de werkbon-PDF.
                    </p>
                    <textarea
                        required
                        aria-required="true"
                        value={description}
                        onChange={(e)=>
                            setDescription(e.target.value)
                        }
                        placeholder="Bijv. 2x scherm installeren"
                        className="
                            w-full border border-gray-200 rounded-lg
                            p-2.5 text-sm text-gray-900 min-h-24
                            placeholder:text-gray-400
                        "
                    />
                </div>
                    )
                }


                <div className="
                    rounded-xl border border-indigo-200
                    bg-indigo-50/60 p-3 space-y-2
                ">
                    <h2 className="font-semibold text-sm text-gray-800">
                        Werkinstructie monteur
                    </h2>
                    <p className="text-xs text-gray-500 leading-snug">
                        Interne instructie voor de monteur.
                        Komt niet in de klant-mail. Plak de setup-mail;
                        je kunt tekst vet, cursief, doorhalen of markeren.
                    </p>
                    <WerkInstructieVeld
                        value={werkInstructie}
                        onChange={setWerkInstructie}
                    />
                </div>


                {
                    !isEngineer && (

                        <>

                            <div className="
                                rounded-xl border border-gray-200
                                bg-slate-50 p-3 space-y-3
                                min-w-0
                            ">

                                {
                                    cameFromPlanning
                                    ?
                                    (
                                        <>
                                            <div>
                                                <h2 className="font-semibold text-sm text-gray-800">
                                                    Planning
                                                </h2>
                                                <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                                                    Deze opdracht wordt op deze dag bij deze monteur(s) ingepland.
                                                </p>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">

                                                <label className="min-w-0 block">
                                                    <span className="text-xs text-gray-500">
                                                        Datum
                                                    </span>
                                                    <input
                                                        type="date"
                                                        value={plannedDate}
                                                        onChange={(e)=>
                                                            setPlannedDate(e.target.value)
                                                        }
                                                        className="
                                                            mt-0.5 w-full border border-gray-200
                                                            rounded-lg p-2.5 text-sm bg-white
                                                            text-gray-900
                                                        "
                                                    />
                                                </label>

                                                <div className="min-w-0">
                                                    <span className="text-xs text-gray-500">
                                                        Monteur
                                                    </span>
                                                    <div className="mt-0.5 flex items-center gap-1.5">
                                                        <select
                                                            value={assignedUserId}
                                                            onChange={(e)=>{
                                                                const nextId =
                                                                    e.target.value;
                                                                setAssignedUserId(nextId);
                                                                setExtraEngineerIds((prev)=>
                                                                    prev.filter((id)=>
                                                                        id !== nextId
                                                                    )
                                                                );
                                                            }}
                                                            className="
                                                                min-w-0 flex-1 border border-gray-200
                                                                rounded-lg p-2.5 text-sm bg-white
                                                                text-gray-900
                                                            "
                                                        >
                                                            <option value="">
                                                                Kies monteur
                                                            </option>
                                                            {
                                                                engineers.map(engineer=>(
                                                                    <option
                                                                        key={engineer.id}
                                                                        value={engineer.id}
                                                                    >
                                                                        {engineer.name}
                                                                    </option>
                                                                ))
                                                            }
                                                        </select>
                                                        <button
                                                            type="button"
                                                            title="Extra monteur toevoegen"
                                                            onClick={addExtraEngineer}
                                                            disabled={
                                                                engineers.filter((engineer)=>
                                                                    engineer.id !== assignedUserId
                                                                    &&
                                                                    !extraEngineerIds.includes(
                                                                        engineer.id
                                                                    )
                                                                ).length === 0
                                                            }
                                                            className="
                                                                shrink-0 h-[42px] w-[42px]
                                                                inline-flex items-center justify-center
                                                                rounded-lg border border-gray-200
                                                                bg-white text-lg font-semibold
                                                                text-[#0066FF]
                                                                hover:border-[#0066FF]/40
                                                                hover:bg-[#e8f0ff]
                                                                disabled:opacity-40
                                                                disabled:hover:bg-white
                                                            "
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                </div>

                                                <label className="min-w-0 block">
                                                    <span className="text-xs text-gray-500">
                                                        Van (optioneel)
                                                    </span>
                                                    <input
                                                        type="time"
                                                        value={startTime}
                                                        onChange={(e)=>
                                                            setStartTime(e.target.value)
                                                        }
                                                        className="
                                                            mt-0.5 w-full border border-gray-200
                                                            rounded-lg p-2.5 text-sm bg-white
                                                            text-gray-900
                                                        "
                                                    />
                                                </label>

                                                <label className="min-w-0 block">
                                                    <span className="text-xs text-gray-500">
                                                        Tot (optioneel)
                                                    </span>
                                                    <input
                                                        type="time"
                                                        value={endTime}
                                                        onChange={(e)=>
                                                            setEndTime(e.target.value)
                                                        }
                                                        className="
                                                            mt-0.5 w-full border border-gray-200
                                                            rounded-lg p-2.5 text-sm bg-white
                                                            text-gray-900
                                                        "
                                                    />
                                                </label>

                                            </div>

                                            {
                                                extraEngineerIds.map((extraId, index)=>(
                                                    <div
                                                        key={`extra-engineer-${index}`}
                                                        className="min-w-0"
                                                    >
                                                        <span className="text-xs text-gray-500">
                                                            Extra monteur
                                                        </span>
                                                        <div className="mt-0.5 flex items-center gap-1.5">
                                                            <select
                                                                value={extraId}
                                                                onChange={(e)=>
                                                                    setExtraEngineerAt(
                                                                        index,
                                                                        e.target.value
                                                                    )
                                                                }
                                                                className="
                                                                    min-w-0 flex-1 border border-gray-200
                                                                    rounded-lg p-2.5 text-sm bg-white
                                                                    text-gray-900
                                                                "
                                                            >
                                                                <option value="">
                                                                    Kies extra monteur
                                                                </option>
                                                                {
                                                                    engineers
                                                                    .filter((engineer)=>
                                                                        engineer.id !== assignedUserId
                                                                        &&
                                                                        (
                                                                            engineer.id === extraId
                                                                            ||
                                                                            !extraEngineerIds.includes(
                                                                                engineer.id
                                                                            )
                                                                        )
                                                                    )
                                                                    .map((engineer)=>(
                                                                        <option
                                                                            key={engineer.id}
                                                                            value={engineer.id}
                                                                        >
                                                                            {engineer.name}
                                                                        </option>
                                                                    ))
                                                                }
                                                            </select>
                                                            <button
                                                                type="button"
                                                                title="Extra monteur verwijderen"
                                                                onClick={()=>
                                                                    removeExtraEngineer(index)
                                                                }
                                                                className="
                                                                    shrink-0 h-[42px] w-[42px]
                                                                    inline-flex items-center justify-center
                                                                    rounded-lg border border-gray-200
                                                                    bg-white text-lg leading-none
                                                                    text-slate-500
                                                                    hover:border-red-200
                                                                    hover:bg-red-50
                                                                    hover:text-red-600
                                                                "
                                                            >
                                                                ×
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))
                                            }
                                        </>
                                    )
                                    :
                                    (
                                        <>
                                            <div>
                                                <h2 className="font-semibold text-sm text-gray-800">
                                                    Planning
                                                </h2>
                                                <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                                                    Kies een vrij moment in de weekplanning.
                                                    Datum, tijd en monteur(s) zet je daar.
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={()=>void save({ goToPlanning:true })}
                                                disabled={saving}
                                                className="
                                                    bg-[#0066FF] text-white
                                                    rounded-lg px-4 py-2
                                                    text-sm font-semibold
                                                    disabled:opacity-50
                                                "
                                            >
                                                {saving ? "Bezig..." : "Inplannen"}
                                            </button>
                                        </>
                                    )
                                }

                            </div>


                            <div>

                                <span className="text-sm text-gray-600">

                                    Bijlagen (plattegronden, foto&apos;s)

                                </span>


                                <label className="
                                    mt-2
                                    flex
                                    flex-col
                                    items-center
                                    justify-center
                                    border-2
                                    border-dashed
                                    border-gray-300
                                    rounded-xl
                                    p-4
                                    text-center
                                    cursor-pointer
                                    hover:bg-gray-50
                                "
                                    onDragOver={(e)=>{
                                        e.preventDefault();
                                    }}
                                    onDrop={(e)=>{
                                        e.preventDefault();
                                        const files = Array.from(
                                            e.dataTransfer.files || []
                                        );
                                        if(files.length){
                                            setPendingFiles((prev)=>[
                                                ...prev,
                                                ...files,
                                            ]);
                                        }
                                    }}
                                >

                                    <span className="text-2xl">📁</span>

                                    <span className="text-sm text-gray-600">

                                        Foto&apos;s of bestanden kiezen

                                    </span>
                                    <span className="text-xs text-gray-400 mt-0.5">
                                        Sleep hierheen of klik (foto&apos;s, PDF, mail)
                                    </span>

                                    <input

                                        type="file"

                                        multiple

                                        accept="image/*,.pdf,.msg,.eml,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.heic,.webp"

                                        className="hidden"

                                        onChange={(e)=>{
                                            if(e.target.files){
                                                setPendingFiles(prev=>[
                                                    ...prev,
                                                    ...Array.from(e.target.files!)
                                                ]);
                                                e.target.value = "";
                                            }
                                        }}

                                    />

                                </label>


                                {
                                    pendingFiles.length > 0 && (

                                        <div className="mt-2 space-y-1">

                                            {
                                                pendingFiles.map((file,index)=>(

                                                    <div

                                                        key={index}

                                                        className="
                                                            flex
                                                            justify-between
                                                            items-center
                                                            text-sm
                                                            border
                                                            rounded-lg
                                                            px-2
                                                            py-1
                                                        "

                                                    >

                                                        <span className="truncate">

                                                            📎 {file.name}

                                                        </span>

                                                        <button

                                                            type="button"

                                                            onClick={()=>
                                                                setPendingFiles(prev=>
                                                                    prev.filter((_,i)=>i !== index)
                                                                )
                                                            }

                                                            className="text-red-500 ml-2"

                                                        >

                                                            ✕

                                                        </button>

                                                    </div>

                                                ))
                                            }

                                        </div>

                                    )
                                }

                            </div>

                        </>

                    )
                }


                <OpleverModulesPicker
                    value={selectedModules}
                    onChange={setSelectedModules}
                    hint={
                        isEngineer
                        ?
                        "Vink aan wat je gaat invullen. Daarna sla je op en vul je de werkbon in."
                        :
                        undefined
                    }
                />


            </section>




            <button
                type="button"
                onClick={()=>void save()}
                disabled={saving}
                className="
                    w-full sm:w-auto
                    bg-[#d6007e] text-white
                    rounded-lg px-4 py-2.5
                    text-sm font-semibold
                    disabled:opacity-50
                "
            >

                {
                    saving
                    ?
                    "Bezig met opslaan..."
                    :
                    cameFromPlanning
                    ?
                    "Opdracht inplannen"
                    :
                    "Opslaan"
                }

            </button>


        </main>

    );

}



export default function NewWorkorderPage(){

    return (

        <Suspense fallback={
            <main className="p-6">Laden...</main>
        }>

            <NewWorkorderInner/>

        </Suspense>

    );

}
