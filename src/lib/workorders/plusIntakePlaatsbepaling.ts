/** PLUS intake-werkbon: schermen plaatsbepaling (etalage, tourniquet, indoor). */

import { getAmsterdamParts } from "@/lib/datetime/amsterdam";

export const PLUS_INDOOR_LOCATIES = [
    { key: "agf_tomaten", label: "1. AGF tomaten" },
    { key: "agf_bananen", label: "2. AGF bananen" },
    { key: "agf_gekoeld", label: "3. AGF gekoelde groenten" },
    { key: "vleeswaren", label: "4. Vleeswaren" },
    { key: "vlees", label: "5. Vlees" },
    { key: "kaas", label: "6. Kaas" },
    { key: "borrel", label: "7. Borrel" },
    { key: "brood", label: "8. Brood" },
    { key: "gebak", label: "9. Gebak" },
    { key: "makerij", label: "10. Makerij" },
    { key: "kantine", label: "11. Kantine" },
    { key: "kassa_1", label: "12. Kassa 1", kassa: true },
    { key: "kassa_2", label: "12. Kassa 2", kassa: true },
    { key: "algemeen", label: "20. Algemeen (buiten verdienmodel)" },
    { key: "anders", label: "Anders / overig (bijlage)" },
] as const;

export type PlusIndoorLocatieKey =
    (typeof PLUS_INDOOR_LOCATIES)[number]["key"];

export const PLUS_LOCATIE_OBJECT = [
    "Indoor",
    "Outdoor",
    "Beide",
] as const;

export const PLUS_ETALAGE_BESTAANDE = [
    "Geen scherm",
    "Ja, scherm in PLUS-behuizing",
    "Ja, bestaand eigen scherm",
    "Anders",
] as const;

export const PLUS_ETALAGE_NIEUWE = [
    'Nieuw 55" scherm met behuizing monteren',
    "Speler achter bestaand scherm plaatsen",
    "Bestaand scherm verplaatsen/kantelen",
    "Geen scherm gewenst",
] as const;

export const PLUS_TOURNIQUET_NIEUWE = [
    'Nieuw 50" scherm met behuizing monteren',
    "Speler achter bestaand scherm plaatsen",
    "Bestaand scherm verplaatsen/kantelen",
    "Geen scherm gewenst",
] as const;

export const PLUS_INDOOR_BESTAANDE = [
    "Bestaand scherm",
    "Geen scherm",
] as const;

export const PLUS_INDOOR_NIEUWE = [
    'Nieuw 50" scherm monteren',
    "Speler achter bestaand scherm",
    "Bestaand scherm verplaatsen/kantelen",
    "Geen scherm gewenst",
    "Geen actie nodig (al een speler of SOC-scherm van M-Cube)",
] as const;

export const PLUS_OUTDOOR_BEUGEL = [
    "Vloer-plafondbuis (als onderdeel van behuizing)",
    "Bestaande hergebruiken (bij eigen scherm)",
    "Anders",
] as const;

export const PLUS_INDOOR_BEUGEL = [
    "Nee",
    "Bestaand hergebruiken",
    "Wandbeugel (PFW 4500)",
    "Plafondbeugel 150 (PUC 2515)",
    "Plafondbeugel 300 (PUC 2530)",
    "Themaframebeugel (oud schroefmodel)",
    "Themaframebeugel (nieuw inhaakmodel)",
    "H2000 verticaal hang (korte voet)",
    "Paviljoen (als H2000 met voet)",
    "Anders",
] as const;

export const PLUS_VLOER_MATERIAAL = [
    "Beton",
    "Tegels",
    "Hout",
    "Anders",
] as const;

export const PLUS_PLAFOND_MATERIAAL = [
    "Beton",
    "Hout",
    "Gips",
    "Wafelplaat",
    "Anders",
] as const;

export const PLUS_PLAFOND_MEERWERK = [
    "Geen",
    "Verlegging tot 450 cm",
    "Verlegging tot 600 cm",
    "Sprong naar de wand tot 150 cm",
    "Anders",
] as const;

export const PLUS_JA_NEE_ONBEKEND = ["Ja", "Nee", "Onbekend"] as const;
export const PLUS_JA_NEE = ["Ja", "Nee"] as const;

export const PLUS_DEMONTAGE_INDOOR = [
    "Demontage gewenst",
    "Ondernemer demonteert zelf",
    "n.v.t.",
] as const;

export const PLUS_AFVOER_INDOOR = [
    "Afvoeren gewenst",
    "Ondernemer voert zelf de schermen af",
    "n.v.t.",
] as const;

export function isPlusAnders(value: string | null | undefined): boolean {
    return (value || "").trim().toLowerCase() === "anders";
}

/** Oude labels — nog in merge/PDF. */
export const PLUS_BESTAANDE = [
    "geen scherm",
    "Bestaand scherm",
] as const;

export const PLUS_NIEUWE_INDOOR = PLUS_INDOOR_NIEUWE;
export const PLUS_NIEUWE_OUTDOOR = PLUS_ETALAGE_NIEUWE;
export const PLUS_ORIENTATIE = [
    "Landscape",
    "Portrait",
    "Portrait (kassa)",
] as const;
export const PLUS_FORMATEN = ['43"', '50"', '55"', '65"', '75"'] as const;
export const PLUS_BEUGEL = PLUS_INDOOR_BEUGEL;
export const PLUS_DEMONTAGE = PLUS_DEMONTAGE_INDOOR;
export const PLUS_AFVOER = PLUS_AFVOER_INDOOR;
export const PLUS_MEERWERK = ["Ja", "Nee"] as const;
export const PLUS_VOORZIENINGEN = [
    "stroom en netwerk afgetekend",
    "alleen stroom",
    "alleen netwerk",
    "niet aanwezig",
] as const;
export const PLUS_VERLENGING = PLUS_PLAFOND_MEERWERK;

export type PlusSchermPositie = {
    id: string;
    locatieKey: string;
    locatieAnders: string;
    bestaande: string;
    bestaandeAnders: string;
    bestaandeOrientatie: string;
    bestaandeFormaat: string;
    lexaan: string;
    nieuwe: string;
    nieuweOrientatie: string;
    nieuweFormaat: string;
    mogelijk75: string;
    beugel: string;
    beugelAnders: string;
    demontage: string;
    afvoeren: string;
    meerwerk: string;
    meerwerkToelichting: string;
    materiaalVloer: string;
    materiaalVloerAnders: string;
    borenVloer: string;
    vloerverwarming: string;
    hoogteSysteemPlafond: string;
    hoogteBouwkundigPlafond: string;
    materiaalPlafond: string;
    materiaalPlafondAnders: string;
    meerwerkPlafond: string;
    meerwerkPlafondAnders: string;
    wcd: string;
    wcdFotoUrl: string;
    stroom: string;
    stroomFotoUrl: string;
    netwerk: string;
    netwerkFotoUrl: string;
    voorzieningen: string;
    obstakels: string;
    obstakelFotoUrl: string;
    bijzonderheden: string;
    fotoUrl: string;
    fotoCaption: string;
    lijnkassa: string;
    verlenging: string;
    verlengingAnders: string;
};

export type PlusIntakeData = {
    winkelnummer: string;
    winkelnaam: string;
    adres: string;
    format: string;
    locatieObject: string;
    uitgevoerdDoor: string;
    uitgevoerdMet: string;
    datumIntake: string;
    contactpersoon: string;
    rolsteiger: string;
    bijzonderMeerwerk: string;
    bijzondereSituaties: string;
    fotoEntreeUrl: string;
    plattegrondUrl: string;
    naamCp: string;
    handtekening: string;
    etalageSchermen: PlusSchermPositie[];
    tourniquetSchermen: PlusSchermPositie[];
    indoorSchermen: PlusSchermPositie[];
};

export function amsterdamDatumInput(date: Date = new Date()): string {
    const p = getAmsterdamParts(date);
    return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function plusSchermId(): string {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID();
    }
    return `s-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function emptyPlusSchermPositie(
    extras: Partial<PlusSchermPositie> = {}
): PlusSchermPositie {
    return {
        id: extras.id || "",
        locatieKey: "",
        locatieAnders: "",
        bestaande: "",
        bestaandeAnders: "",
        bestaandeOrientatie: "",
        bestaandeFormaat: "",
        lexaan: "",
        nieuwe: "",
        nieuweOrientatie: "",
        nieuweFormaat: "",
        mogelijk75: "",
        beugel: "",
        beugelAnders: "",
        demontage: "",
        afvoeren: "",
        meerwerk: "",
        meerwerkToelichting: "",
        materiaalVloer: "",
        materiaalVloerAnders: "",
        borenVloer: "",
        vloerverwarming: "",
        hoogteSysteemPlafond: "",
        hoogteBouwkundigPlafond: "",
        materiaalPlafond: "",
        materiaalPlafondAnders: "",
        meerwerkPlafond: "",
        meerwerkPlafondAnders: "",
        wcd: "",
        wcdFotoUrl: "",
        stroom: "",
        stroomFotoUrl: "",
        netwerk: "",
        netwerkFotoUrl: "",
        voorzieningen: "",
        obstakels: "",
        obstakelFotoUrl: "",
        bijzonderheden: "",
        fotoUrl: "",
        fotoCaption: "",
        lijnkassa: "",
        verlenging: "",
        verlengingAnders: "",
        ...extras,
    };
}

export function nieuwPlusScherm(
    extras: Partial<PlusSchermPositie> = {}
): PlusSchermPositie {
    return emptyPlusSchermPositie({ ...extras, id: plusSchermId() });
}

export function emptyPlusIntakeData(): PlusIntakeData {
    return {
        winkelnummer: "",
        winkelnaam: "",
        adres: "",
        format: "",
        locatieObject: "",
        uitgevoerdDoor: "",
        uitgevoerdMet: "",
        datumIntake: "",
        contactpersoon: "",
        rolsteiger: "",
        bijzonderMeerwerk: "",
        bijzondereSituaties: "",
        fotoEntreeUrl: "",
        plattegrondUrl: "",
        naamCp: "",
        handtekening: "",
        etalageSchermen: [],
        tourniquetSchermen: [],
        indoorSchermen: [],
    };
}

function asRecord(value: unknown): Record<string, unknown> | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return null;
    }
    return value as Record<string, unknown>;
}

function mergePositie(raw: unknown): PlusSchermPositie {
    const empty = emptyPlusSchermPositie();
    const rec = asRecord(raw);
    if (!rec) return empty;
    const next = { ...empty };
    for (const key of Object.keys(empty) as (keyof PlusSchermPositie)[]) {
        const val = rec[key];
        if (typeof val === "string") {
            next[key] = val;
        }
    }
    if (!next.id) {
        next.id = plusSchermId();
    }
    return next;
}

function mergeSchermLijst(
    rawList: unknown,
    legacy: unknown
): PlusSchermPositie[] {
    if (Array.isArray(rawList)) {
        const mapped = rawList.map((item) => mergePositie(item));
        if (
            mapped.length === 1
            && !plusPositieHeeftInhoud(mapped[0])
        ) {
            return [];
        }
        return mapped;
    }
    const old = mergePositie(legacy);
    if (plusPositieHeeftInhoud(old)) {
        return [old];
    }
    return [];
}

export function mergePlusIntakeData(raw: unknown): PlusIntakeData {
    const empty = emptyPlusIntakeData();
    const rec = asRecord(raw);
    if (!rec) return empty;

    const indoorFromRecord: PlusSchermPositie[] = [];
    const indoorRaw = asRecord(rec.indoor);
    if (indoorRaw) {
        for (const loc of PLUS_INDOOR_LOCATIES) {
            const p = mergePositie(indoorRaw[loc.key]);
            if (plusPositieHeeftInhoud(p)) {
                indoorFromRecord.push({ ...p, locatieKey: loc.key });
            }
        }
    }

    const indoorSchermen =
        Array.isArray(rec.indoorSchermen)
            ? mergeSchermLijst(rec.indoorSchermen, null)
            : indoorFromRecord;

    const str = (key: string) =>
        typeof rec[key] === "string" ? (rec[key] as string) : "";

    return {
        ...empty,
        winkelnummer: str("winkelnummer"),
        winkelnaam: str("winkelnaam"),
        adres: str("adres"),
        format: str("format"),
        locatieObject: str("locatieObject"),
        uitgevoerdDoor: str("uitgevoerdDoor"),
        uitgevoerdMet: str("uitgevoerdMet"),
        datumIntake: str("datumIntake"),
        contactpersoon: str("contactpersoon"),
        rolsteiger: str("rolsteiger"),
        bijzonderMeerwerk: str("bijzonderMeerwerk"),
        bijzondereSituaties: str("bijzondereSituaties"),
        fotoEntreeUrl: str("fotoEntreeUrl"),
        plattegrondUrl: str("plattegrondUrl"),
        naamCp: str("naamCp") || str("contactpersoon"),
        handtekening: str("handtekening"),
        etalageSchermen: mergeSchermLijst(rec.etalageSchermen, rec.etalage),
        tourniquetSchermen: mergeSchermLijst(
            rec.tourniquetSchermen,
            rec.tourniquet
        ),
        indoorSchermen,
    };
}

export function plusPositieHeeftInhoud(p: PlusSchermPositie): boolean {
    return Boolean(
        p.bestaande
        || p.nieuwe
        || p.beugel
        || p.stroom
        || p.netwerk
        || p.wcd
        || p.bijzonderheden
        || p.fotoUrl
        || p.locatieKey
        || p.lexaan
        || p.borenVloer
        || p.obstakels
    );
}

export function plusNieuweIsScherm(nieuwe: string): boolean {
    const n = nieuwe.trim().toLowerCase();
    if (!n) return false;
    if (n.startsWith("geen scherm")) return false;
    if (n.startsWith("geen actie")) return false;
    return true;
}

export function plusIndoorLocatieLabel(key: string, anders?: string): string {
    const loc = PLUS_INDOOR_LOCATIES.find((item) => item.key === key);
    if (key === "anders" && anders?.trim()) {
        return anders.trim();
    }
    return loc?.label || key || "Indoor scherm";
}

export function plusIntakeAantallen(data: PlusIntakeData): {
    etalage: number;
    tourniquet: number;
    indoor: number;
    totaal: number;
} {
    const object = (data.locatieObject || "").trim().toLowerCase();
    const toonOutdoor = object === "outdoor" || object === "beide";
    const toonIndoor = object === "indoor" || object === "beide";
    const etalage = toonOutdoor
        ? (data.etalageSchermen || []).filter(plusPositieHeeftInhoud).length
        : 0;
    const tourniquet = toonOutdoor
        ? (data.tourniquetSchermen || []).filter(plusPositieHeeftInhoud).length
        : 0;
    const indoor = toonIndoor
        ? (data.indoorSchermen || []).filter(plusPositieHeeftInhoud).length
        : 0;
    return {
        etalage,
        tourniquet,
        indoor,
        totaal: etalage + tourniquet + indoor,
    };
}

export type PlusIntakeSamenvattingRij = {
    type: string;
    locatie: string;
    bestaande: string;
    nieuwe: string;
    beugel: string;
    stroom: string;
    netwerk: string;
};

function beugelTekst(p: PlusSchermPositie): string {
    if (isPlusAnders(p.beugel)) {
        return p.beugelAnders || "Anders";
    }
    return p.beugel;
}

export function plusIntakeSamenvatting(
    data: PlusIntakeData
): PlusIntakeSamenvattingRij[] {
    const rijen: PlusIntakeSamenvattingRij[] = [];
    const object = (data.locatieObject || "").trim().toLowerCase();
    const toonOutdoor = object === "outdoor" || object === "beide";
    const toonIndoor = object === "indoor" || object === "beide";

    (toonOutdoor ? data.etalageSchermen || [] : []).forEach((p, i) => {
        if (!plusPositieHeeftInhoud(p)) return;
        rijen.push({
            type: "Etalage",
            locatie: `Etalage ${i + 1}`,
            bestaande: isPlusAnders(p.bestaande)
                ? p.bestaandeAnders || "Anders"
                : p.bestaande,
            nieuwe: p.nieuwe,
            beugel: beugelTekst(p),
            stroom: p.wcd,
            netwerk: p.netwerk,
        });
    });

    (toonOutdoor ? data.tourniquetSchermen || [] : []).forEach((p, i) => {
        if (!plusPositieHeeftInhoud(p)) return;
        rijen.push({
            type: "Tourniquet",
            locatie: `Tourniquet ${i + 1}`,
            bestaande: isPlusAnders(p.bestaande)
                ? p.bestaandeAnders || "Anders"
                : p.bestaande,
            nieuwe: p.nieuwe,
            beugel: beugelTekst(p),
            stroom: p.wcd,
            netwerk: p.netwerk,
        });
    });

    (toonIndoor ? data.indoorSchermen || [] : []).forEach((p, i) => {
        if (!plusPositieHeeftInhoud(p)) return;
        rijen.push({
            type: "Indoor",
            locatie:
                plusIndoorLocatieLabel(p.locatieKey, p.locatieAnders)
                || `Indoor ${i + 1}`,
            bestaande: p.bestaande,
            nieuwe: p.nieuwe,
            beugel: beugelTekst(p),
            stroom: p.stroom,
            netwerk: p.netwerk,
        });
    });

    return rijen;
}

export function plusIntakeOntbrekendeLocatiefoto(
    data: PlusIntakeData
): { field: string; message: string } | null {
    const object = (data.locatieObject || "").trim().toLowerCase();
    const toonOutdoor = object === "outdoor" || object === "beide";
    const toonIndoor = object === "indoor" || object === "beide";

    const groepen: { type: string; lijst: PlusSchermPositie[] }[] = [];
    if (toonOutdoor) {
        groepen.push({ type: "Etalagescherm", lijst: data.etalageSchermen || [] });
        groepen.push({
            type: "Tourniquetscherm",
            lijst: data.tourniquetSchermen || [],
        });
    }
    if (toonIndoor) {
        groepen.push({ type: "Indoorscherm", lijst: data.indoorSchermen || [] });
    }

    for (const groep of groepen) {
        for (let i = 0; i < groep.lijst.length; i++) {
            const p = groep.lijst[i];
            if ((p.fotoUrl || "").trim()) continue;
            const titel =
                groep.type === "Indoorscherm"
                    ? plusIndoorLocatieLabel(p.locatieKey, p.locatieAnders)
                      || `Indoorscherm ${i + 1}`
                    : `${groep.type} ${i + 1}`;
            return {
                field: `plus-foto-locatie-${p.id || titel}`,
                message: `Foto locatie ${titel} is verplicht.`,
            };
        }
    }
    return null;
}
