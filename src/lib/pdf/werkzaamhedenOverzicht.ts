import {
    audioBlokkenVoorPdf,
    audioBlokHeeftGegevens,
} from "@/lib/pdf/opleverMateriaalRijen";
import {
    EVALUE8_SECTIES,
} from "@/lib/workorders/evalue8Formulier";
import {
    VIDEOWALL_SOORTEN,
    isOpleverWerkzaamheid,
    videowallStorageKey,
    werkzaamheidVanActie,
} from "@/lib/workorders/opleverModules";
import {
    beugelLabel,
    schermHeeftGegevens,
} from "@/types/installatieRuimtes";
import {
    parseAantal,
    type ExtraKosten,
    type OpleverData,
} from "@/types/oplever";

export type WerkzaamheidOverzichtRij = {
    categorie: string;
    werkzaamheid: string;
    specificatie: string;
    aantal: string;
};

function werkzaamheidTitel(key: string): string {
    if (key === "hermontage") return "Hermontage";
    if (key === "demontage") return "Demontage";
    if (key === "montage") return "Montage";
    return key;
}

function extraKostenRij(
    categorie: string,
    label: string,
    blok: ExtraKosten | undefined
): WerkzaamheidOverzichtRij | null {
    if (!blok) {
        return null;
    }
    if (!blok.actief && !(blok.kosten || "").trim()) {
        return null;
    }
    const spec = [
        (blok.kosten || "").trim() ? `€ ${blok.kosten}` : "",
        blok.voorgeschoten === true ? "voorgeschoten" : "",
    ]
        .filter(Boolean)
        .join(" · ");
    return {
        categorie,
        werkzaamheid: label,
        specificatie: spec,
        aantal: "1",
    };
}

export function werkzaamhedenOverzichtRijen(
    data: OpleverData
): WerkzaamheidOverzichtRij[] {
    const rijen: WerkzaamheidOverzichtRij[] = [];
    const i = data.installatie;

    for (const ruimte of i.ruimtes || []) {
        const schermen = (ruimte.schermen || []).filter(schermHeeftGegevens);
        for (const scherm of schermen) {
            const werk = werkzaamheidVanActie(ruimte.actie || "") || "montage";
            const formaat =
                scherm.formaat === "Anders"
                    ? scherm.formaatAnders || "Anders"
                    : scherm.formaat;
            const spec = [
                ruimte.naam,
                formaat,
                scherm.locatie,
                scherm.beugel ? beugelLabel(scherm.beugel) : "",
                scherm.label,
                scherm.serienummer ? `S/N ${scherm.serienummer}` : "",
                scherm.playerSerienummer
                    ? `player ${scherm.playerSerienummer}`
                    : "",
            ]
                .filter(Boolean)
                .join(" · ");
            rijen.push({
                categorie: "Schermen",
                werkzaamheid: werkzaamheidTitel(werk),
                specificatie: spec,
                aantal: "1",
            });
        }
    }

    const videowallTypes = ["montage", "hermontage", "demontage"] as const;
    for (const soort of VIDEOWALL_SOORTEN) {
        for (const type of videowallTypes) {
            const storageKey = videowallStorageKey(soort.key, type);
            const items = i.videowallItemsPerType?.[storageKey]
                ?? (i.videowallItemsPerType?.[type] ?? []).filter((item) => {
                    const veldType = (item.type || "").trim();
                    return soort.key === "led"
                        ? veldType === "LED"
                        : veldType !== "LED";
                });
            const gevuld = items.filter((item) =>
                Object.values(item).some((value) => String(value || "").trim())
            );
            if (gevuld.length === 0) {
                continue;
            }
            const sns = gevuld
                .flatMap((item) =>
                    [
                        item.playerSerienummer
                            ? `aansturing ${item.playerSerienummer}`
                            : "",
                        item.controllerSerienummer
                            ? `controller ${item.controllerSerienummer}`
                            : "",
                    ].filter(Boolean)
                )
                .join(" · ");
            rijen.push({
                categorie: soort.label,
                werkzaamheid: werkzaamheidTitel(type),
                specificatie: [
                    `${gevuld.length} videowall${gevuld.length === 1 ? "" : "s"}`,
                    sns,
                ]
                    .filter(Boolean)
                    .join(" · "),
                aantal: String(gevuld.length),
            });
        }
    }

    for (const kb of i.kioskBlokken || []) {
        if (
            !(
                kb.status ||
                kb.omschrijving ||
                kb.aantal ||
                kb.formaat ||
                kb.merk
            )
        ) {
            continue;
        }
        const soort = isOpleverWerkzaamheid(kb.soort)
            ? kb.soort
            : kb.status === "Gedemonteerd"
              ? "demontage"
              : "montage";
        const formaat =
            kb.formaat === "Anders" ? kb.formaatAnders || "Anders" : kb.formaat;
        rijen.push({
            categorie: "Kiosk",
            werkzaamheid: werkzaamheidTitel(soort),
            specificatie: [
                kb.omschrijving,
                formaat,
                kb.merk,
                kb.type,
                kb.serienummer ? `S/N ${kb.serienummer}` : "",
            ]
                .filter(Boolean)
                .join(" · "),
            aantal: kb.aantal || "1",
        });
    }

    for (const type of videowallTypes) {
        const items = i.mediaplayersItemsPerType?.[type] ?? [];
        const gevuld = items.filter(
            (item) => item.merk || item.type || item.serienummer
        );
        if (gevuld.length === 0) {
            continue;
        }
        rijen.push({
            categorie: "Mediaplayers",
            werkzaamheid: werkzaamheidTitel(type),
            specificatie: [
                `${gevuld.length} player${gevuld.length === 1 ? "" : "s"}`,
                ...gevuld
                    .map((item) => item.serienummer)
                    .filter(Boolean)
                    .map((sn) => `S/N ${sn}`),
            ].join(" · "),
            aantal: String(gevuld.length),
        });
    }

    for (const { titel, blok } of audioBlokkenVoorPdf(data)) {
        if (!audioBlokHeeftGegevens(blok)) {
            continue;
        }
        const type = titel.toLowerCase().includes("hermontage")
            ? "hermontage"
            : titel.toLowerCase().includes("demontage")
              ? "demontage"
              : "montage";
        const aantallen = [
            blok.speakersPlafond
                ? `${blok.speakersPlafond} plafond`
                : "",
            blok.speakersWand ? `${blok.speakersWand} wand` : "",
            blok.speakersSubwoofers
                ? `${blok.speakersSubwoofers} sub`
                : "",
            blok.speakers ? `${blok.speakers} speakers` : "",
        ].filter(Boolean);
        const n =
            parseAantal(blok.speakersPlafond) +
            parseAantal(blok.speakersWand) +
            parseAantal(blok.speakersSubwoofers) +
            parseAantal(blok.speakers);
        rijen.push({
            categorie: "Audio",
            werkzaamheid: werkzaamheidTitel(type),
            specificatie: aantallen.join(" · ") || "Audio-installatie",
            aantal: n > 0 ? String(n) : "1",
        });
    }

    for (const sectie of EVALUE8_SECTIES) {
        for (const regel of sectie.regels) {
            const item = data.evalue8?.[regel.key];
            if (!item?.aan) {
                continue;
            }
            rijen.push({
                categorie: "eValue8",
                werkzaamheid: sectie.titel,
                specificatie: regel.naam,
                aantal: (item.aantal || "").trim() || "1",
            });
        }
    }

    const extra = [
        extraKostenRij("Extra kosten", "Parkeerkosten", data.tarief.parkeerkosten),
        extraKostenRij("Extra kosten", "Materiaalkosten", data.tarief.materiaalkosten),
        extraKostenRij("Extra kosten", "Séjour", data.tarief.sejour),
    ].filter((rij): rij is WerkzaamheidOverzichtRij => Boolean(rij));
    rijen.push(...extra);

    return rijen;
}

function aantalVan(rij: WerkzaamheidOverzichtRij): number {
    const n = parseAantal(rij.aantal);
    return n > 0 ? n : 1;
}

function categorieLabel(categorie: string, n: number): string {
    if (categorie === "Schermen") {
        return n === 1 ? "1 scherm" : `${n} schermen`;
    }
    if (categorie === "Kiosk") {
        return n === 1 ? "1 kiosk" : `${n} kiosken`;
    }
    if (categorie === "Mediaplayers") {
        return n === 1 ? "1 mediaplayer" : `${n} mediaplayers`;
    }
    if (categorie === "Audio") {
        return "complete audio-installatie";
    }
    if (categorie === "LCD videowall" || categorie === "LED videowall") {
        return n === 1 ? `1 ${categorie}` : `${n} ${categorie}s`;
    }
    if (categorie === "eValue8") {
        return n === 1 ? "1 eValue8-onderdeel" : `${n} eValue8-onderdelen`;
    }
    return n === 1 ? categorie : `${n}× ${categorie}`;
}

function werkVoorvoegsel(werkzaamheid: string): string {
    if (werkzaamheid === "Demontage") {
        return "Demontage van";
    }
    if (werkzaamheid === "Hermontage") {
        return "Hermontage van";
    }
    return "Installatie van";
}

/** Korte zin onder locatiegegevens, bijv. "Installatie van 3 schermen, complete audio-installatie". */
export function uitgevoerdeWerkzaamhedenSamenvatting(
    data: OpleverData
): string {
    const rijen = werkzaamhedenOverzichtRijen(data).filter(
        (rij) => rij.categorie !== "Extra kosten"
    );
    if (rijen.length === 0) {
        return "";
    }

    const groepen = new Map<string, Map<string, number>>();
    for (const rij of rijen) {
        const werk = rij.werkzaamheid || "Montage";
        const perCat = groepen.get(werk) ?? new Map<string, number>();
        perCat.set(
            rij.categorie,
            (perCat.get(rij.categorie) || 0) + aantalVan(rij)
        );
        groepen.set(werk, perCat);
    }

    const zinnen: string[] = [];
    for (const [werk, perCat] of groepen) {
        const delen = [...perCat.entries()].map(([cat, n]) =>
            categorieLabel(cat, n)
        );
        if (delen.length === 1 && delen[0].startsWith("complete ")) {
            zinnen.push(
                werk === "Demontage"
                    ? "Complete audio-demontage"
                    : werk === "Hermontage"
                      ? "Complete audio-hermontage"
                      : "Complete audio-installatie"
            );
            continue;
        }
        zinnen.push(`${werkVoorvoegsel(werk)} ${delen.join(", ")}`);
    }

    return zinnen.join("; ");
}
