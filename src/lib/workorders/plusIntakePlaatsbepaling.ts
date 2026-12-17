/** InControl: Opleverformulier Intake PLUS schermen plaatsbepalingen */

export const PLUS_INDOOR_LOCATIES = [
    { key: "agf_tomaten", label: "1. AGF Tomaten" },
    { key: "agf_bananen", label: "2. AGF Bananen" },
    { key: "agf_gekoeld", label: "3. AGF Gekoelde groenten" },
    { key: "vleeswaren", label: "4. Vleeswaren" },
    { key: "vlees", label: "5. Vlees" },
    { key: "kaas", label: "6. Kaas" },
    { key: "borrel", label: "7. Borrel" },
    { key: "brood", label: "8. Brood" },
    { key: "gebak", label: "9. Gebak" },
    { key: "makerij", label: "10. Makerij" },
    { key: "kantine", label: "11. Kantine" },
    { key: "algemeen", label: "20. Algemeen (buiten verdienmodel)" },
    { key: "kassa_1", label: "12. Kassa 1", kassa: true },
    { key: "kassa_2", label: "12. Kassa 2", kassa: true },
] as const;

export type PlusIndoorLocatieKey =
    (typeof PLUS_INDOOR_LOCATIES)[number]["key"];

export const PLUS_BESTAANDE = [
    "geen scherm",
    "Bestaand scherm",
] as const;

export const PLUS_NIEUWE_INDOOR = [
    "geen scherm gewenst",
    "Nieuw scherm monteren (default 50\")",
] as const;

export const PLUS_NIEUWE_OUTDOOR = [
    "geen scherm",
    "nieuw 55\" scherm met behuizing monteren",
] as const;

export const PLUS_ORIENTATIE = [
    "Landscape",
    "Portrait",
    "Portrait (kassa)",
] as const;

export const PLUS_FORMATEN = ['43"', '50"', '55"', '65"', '75"'] as const;

export const PLUS_BEUGEL = [
    "Wandbeugel (PFW 4500)",
    "Bestaand hergebruiken",
    "Vloer plafondbuis (als onderdeel van behuizing)",
    "geen beugel",
    "anders",
] as const;

export const PLUS_DEMONTAGE = [
    "Demontage gewenst",
    "niet van toepassing",
] as const;

export const PLUS_AFVOER = [
    "Afvoeren gewenst",
    "niet van toepassing",
] as const;

export const PLUS_MEERWERK = [
    "Geen meerwerk",
    "Meerwerk (toelichten)",
] as const;

export const PLUS_VOORZIENINGEN = [
    "stroom en netwerk afgetekend",
    "alleen stroom",
    "alleen netwerk",
    "niet aanwezig",
] as const;

export const PLUS_VERLENGING = [
    "niet van toepassing",
    "Verlenging tot 450 cm",
    "Sprong naar de wand",
    "anders",
] as const;

export type PlusSchermPositie = {
    bestaande: string;
    bestaandeOrientatie: string;
    bestaandeFormaat: string;
    nieuwe: string;
    nieuweOrientatie: string;
    nieuweFormaat: string;
    beugel: string;
    beugelAnders: string;
    demontage: string;
    afvoeren: string;
    meerwerk: string;
    meerwerkToelichting: string;
    stroom: string;
    netwerk: string;
    voorzieningen: string;
    bijzonderheden: string;
    fotoUrl: string;
    fotoCaption: string;
    lijnkassa: string;
    mogelijk75: string;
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
    etalage: PlusSchermPositie;
    tourniquet: PlusSchermPositie;
    indoor: Record<string, PlusSchermPositie>;
};

export function emptyPlusSchermPositie(): PlusSchermPositie {
    return {
        bestaande: "",
        bestaandeOrientatie: "",
        bestaandeFormaat: "",
        nieuwe: "",
        nieuweOrientatie: "",
        nieuweFormaat: "",
        beugel: "",
        beugelAnders: "",
        demontage: "",
        afvoeren: "",
        meerwerk: "",
        meerwerkToelichting: "",
        stroom: "",
        netwerk: "",
        voorzieningen: "",
        bijzonderheden: "",
        fotoUrl: "",
        fotoCaption: "",
        lijnkassa: "",
        mogelijk75: "",
        verlenging: "",
        verlengingAnders: "",
    };
}

export function emptyPlusIntakeData(): PlusIntakeData {
    const indoor: Record<string, PlusSchermPositie> = {};
    for (const loc of PLUS_INDOOR_LOCATIES) {
        indoor[loc.key] = emptyPlusSchermPositie();
    }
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
        etalage: emptyPlusSchermPositie(),
        tourniquet: emptyPlusSchermPositie(),
        indoor,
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
    return next;
}

export function mergePlusIntakeData(raw: unknown): PlusIntakeData {
    const empty = emptyPlusIntakeData();
    const rec = asRecord(raw);
    if (!rec) return empty;

    const indoor = { ...empty.indoor };
    const indoorRaw = asRecord(rec.indoor);
    if (indoorRaw) {
        for (const loc of PLUS_INDOOR_LOCATIES) {
            indoor[loc.key] = mergePositie(indoorRaw[loc.key]);
        }
    }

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
        etalage: mergePositie(rec.etalage),
        tourniquet: mergePositie(rec.tourniquet),
        indoor,
    };
}

export function plusPositieHeeftInhoud(p: PlusSchermPositie): boolean {
    return Boolean(
        p.bestaande
        || p.nieuwe
        || p.beugel
        || p.stroom
        || p.netwerk
        || p.bijzonderheden
        || p.fotoUrl
    );
}

export function plusNieuweIsScherm(nieuwe: string): boolean {
    const n = nieuwe.trim().toLowerCase();
    if (!n) return false;
    if (n.startsWith("geen scherm")) return false;
    return true;
}

export function plusIntakeAantallen(data: PlusIntakeData): {
    etalage: number;
    tourniquet: number;
    indoor: number;
    totaal: number;
} {
    const etalage = plusNieuweIsScherm(data.etalage.nieuwe) ? 1 : 0;
    const tourniquet = plusNieuweIsScherm(data.tourniquet.nieuwe) ? 1 : 0;
    let indoor = 0;
    for (const loc of PLUS_INDOOR_LOCATIES) {
        if (plusNieuweIsScherm(data.indoor[loc.key]?.nieuwe || "")) {
            indoor += 1;
        }
    }
    return { etalage, tourniquet, indoor, totaal: etalage + tourniquet + indoor };
}
