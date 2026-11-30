export type Evalue8Invoer = "aantal" | "uren";

export type Evalue8RegelDef = {
    key: string;
    naam: string;
    toelichting: string;
    invoer: Evalue8Invoer;
};

export type Evalue8SectieDef = {
    titel: string;
    vraag?: string;
    regels: Evalue8RegelDef[];
};

export const EVALUE8_SECTIES: Evalue8SectieDef[] = [
    {
        titel: "Werkplekinstallatie (WKS)",
        vraag: "Welke werkzaamheden zijn uitgevoerd?",
        regels: [
            {
                key: "wks_easy",
                naam: "Installatie WKS Easy",
                toelichting:
                    "Aansluiting op stroomvoorziening (230 V) en netwerk, maximaal 1 meter.",
                invoer: "aantal",
            },
            {
                key: "wks_full",
                naam: "Installatie WKS Full",
                toelichting:
                    "Aansluiting op stroomvoorziening (230 V) en netwerk, maximaal 3 meter.",
                invoer: "aantal",
            },
            {
                key: "wks_vervolg_kort",
                naam: "Vervolginstallatie (kort)",
                toelichting: "Tijdsduur korter dan 15 minuten.",
                invoer: "uren",
            },
            {
                key: "wks_vervolg_lang",
                naam: "Vervolginstallatie (lang)",
                toelichting: "Tijdsduur vanaf 15 minuten.",
                invoer: "uren",
            },
        ],
    },
    {
        titel: "Kioskinstallatie",
        vraag: "Welke werkzaamheden zijn uitgevoerd?",
        regels: [
            {
                key: "kiosk_easy",
                naam: "Installatie Kiosk Easy",
                toelichting: "Bekabeling tot maximaal 1 meter.",
                invoer: "aantal",
            },
            {
                key: "kiosk_full",
                naam: "Installatie Kiosk Full",
                toelichting: "Bekabeling tot maximaal 3 meter.",
                invoer: "aantal",
            },
            {
                key: "kiosk_extended",
                naam: "Installatie Kiosk Extended",
                toelichting: "Bekabeling tot maximaal 10 meter.",
                invoer: "aantal",
            },
            {
                key: "kiosk_demontage",
                naam: "Demontage Kiosk",
                toelichting: "Demonteren en verwijderen van een bestaande kiosk.",
                invoer: "aantal",
            },
        ],
    },
    {
        titel: "Digital Signage (DS)",
        vraag: "Welke werkzaamheden zijn uitgevoerd?",
        regels: [
            {
                key: "ds_extra_scherm",
                naam: "Extra scherm op locatie",
                toelichting:
                    "Uitsluitend in combinatie met een volledige installatie.",
                invoer: "aantal",
            },
            {
                key: "ds_player",
                naam: "Installatie DS Player",
                toelichting:
                    "Installeren en aansluiten van een mediaspeler op een bestaand scherm.",
                invoer: "aantal",
            },
            {
                key: "ds_swap",
                naam: "Installatie DS Swap",
                toelichting:
                    "Vervangen van een scherm of mediaspeler binnen een bestaande installatie.",
                invoer: "aantal",
            },
        ],
    },
    {
        titel: "Service, software en storingen",
        vraag: "Welke werkzaamheden zijn uitgevoerd?",
        regels: [
            {
                key: "balie_software",
                naam: "Installatie baliesoftware",
                toelichting: "Software-installatie van de baliesoftware.",
                invoer: "aantal",
            },
            {
                key: "storing_type1",
                naam: "Storing Type 1",
                toelichting:
                    "Inclusief voorrijkosten en één uur installatiewerkzaamheden.",
                invoer: "uren",
            },
            {
                key: "storing_type2",
                naam: "Storing Type 2",
                toelichting:
                    "Maximaal één uur installatiewerkzaamheden, exclusief voorrijkosten.",
                invoer: "uren",
            },
        ],
    },
];

export const EVALUE8_SPARE_TYPES: {
    key: "btr5" | "gd" | "kiosk156" | "kiosk21";
    naam: string;
}[] = [
    { key: "btr5", naam: "BTR 5" },
    { key: "gd", naam: "GD" },
    { key: "kiosk156", naam: "Kiosk Tablet 15,6 inch" },
    { key: "kiosk21", naam: "Kiosk Tablet 21 inch" },
];
