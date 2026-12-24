import {
    alleVideowallItems,
} from "@/lib/aanvraag/videowallItems";
import {
    aantalPanelenVanConfiguratie,
    panelenUitVelden,
    syncVideowallPanelen,
} from "@/lib/workorders/videowallPanelen";
import {
    audioBlokkenVoorPdf,
    materiaalSnTabelrijen,
} from "@/lib/pdf/opleverMateriaalRijen";
import {
    schermHeeftGegevens,
    splitMerkType,
} from "@/types/installatieRuimtes";
import {
    parseAantal,
    resizeMediaplayerItems,
    type OpleverData,
} from "@/types/oplever";

export type OpleverSerienummerRij = {
    onderdeel: string;
    merk: string;
    type: string;
    serienummer: string;
    extra: string;
};

function veld(value: unknown): string {
    if (typeof value === "string") {
        return value.trim();
    }
    if (typeof value === "number" && Number.isFinite(value)) {
        return String(value);
    }
    return "";
}

function rij(
    onderdeel: string,
    merk: string,
    type: string,
    serienummer: string,
    extra = "",
    altijd = false
): OpleverSerienummerRij | null {
    const naam = veld(onderdeel);
    const merkTekst = veld(merk);
    const typeTekst = veld(type);
    const sn = veld(serienummer);
    const extraTekst = veld(extra);
    if (!altijd && !sn && !merkTekst && !typeTekst && !extraTekst) {
        return null;
    }
    if (!naam && !merkTekst && !typeTekst && !sn) {
        return null;
    }
    return {
        onderdeel: naam,
        merk: merkTekst,
        type: typeTekst,
        serienummer: sn,
        extra: extraTekst,
    };
}

/** Alle ingevulde serienummers uit het opleverformulier, voor de werkbon-PDF. */
export function alleOpleverSerienummers(
    data: OpleverData
): OpleverSerienummerRij[] {
    const rijen: OpleverSerienummerRij[] = [];
    const i = data.installatie;

    for (const ruimte of i.ruimtes || []) {
        for (const [index, scherm] of (ruimte.schermen || [])
            .filter(schermHeeftGegevens)
            .entries()) {
            const label = scherm.label || `Scherm ${index + 1}`;
            const schermMerk =
                scherm.merk || splitMerkType(scherm.merkType || "").merk;
            const schermType =
                scherm.type || splitMerkType(scherm.merkType || "").type;
            const extra = [ruimte.naam, scherm.locatie, scherm.mac]
                .filter(Boolean)
                .join(" · ");
            const schermRij = rij(
                label,
                schermMerk,
                schermType,
                scherm.serienummer,
                extra
            );
            if (schermRij) rijen.push(schermRij);

            const playerMerk =
                scherm.playerMerk
                || splitMerkType(scherm.playerMerkType || "").merk;
            const playerType =
                scherm.playerType
                || splitMerkType(scherm.playerMerkType || "").type;
            const playerRij = rij(
                `${label} — aansturing`,
                playerMerk,
                playerType,
                scherm.playerSerienummer,
                scherm.playerMac || ""
            );
            if (playerRij) rijen.push(playerRij);
        }
    }

    const walls = alleVideowallItems(i);
    walls.forEach((velden, wallIndex) => {
        const soort =
            (velden.type || "").trim() === "LED"
                ? "LED videowall"
                : (velden.type || "").trim() === "LCD"
                  ? "LCD videowall"
                  : "Videowall";
        const loc = velden.locatie || velden.opmerking || "";
        const prefix =
            walls.length > 1 ? `${soort} ${wallIndex + 1}` : soort;
        const playerRij = rij(
            `${prefix} — aansturing`,
            velden.playerMerk,
            velden.playerType,
            velden.playerSerienummer,
            [loc, velden.playerMac].filter(Boolean).join(" · ")
        );
        if (playerRij) rijen.push(playerRij);
        const controllerRij = rij(
            `${prefix} — controller`,
            velden.controllerMerk,
            velden.controllerType,
            velden.controllerSerienummer,
            [loc, velden.controllerIp].filter(Boolean).join(" · ")
        );
        if (controllerRij) rijen.push(controllerRij);

        const count = aantalPanelenVanConfiguratie(velden.configuratie || "");
        const panelen = syncVideowallPanelen(panelenUitVelden(velden), count);
        panelen.forEach((paneel, index) => {
            const paneelRij = rij(
                `${prefix} — scherm ${index + 1}`,
                paneel.merk,
                paneel.type,
                paneel.serienummer,
                paneel.mac
            );
            if (paneelRij) rijen.push(paneelRij);
        });
    });

    (i.kioskBlokken || []).forEach((kb, index) => {
        const kioskRij = rij(
            kb.omschrijving || `Kiosk ${index + 1}`,
            kb.merk,
            kb.type,
            kb.serienummer,
            kb.mac
        );
        if (kioskRij) rijen.push(kioskRij);
    });

    for (const type of ["montage", "hermontage", "demontage"] as const) {
        const aantal = i.mediaplayersPerType?.[type];
        const stored = i.mediaplayersItemsPerType?.[type];
        const n = Math.max(parseAantal(aantal), stored?.length ?? 0);
        if (n <= 0) continue;
        const items = resizeMediaplayerItems(stored, n);
        items.forEach((player, index) => {
            const playerRij = rij(
                `Mediaplayer ${index + 1} (${type})`,
                player.merk,
                player.type,
                player.serienummer,
                [player.locatie, player.mac].filter(Boolean).join(" · ")
            );
            if (playerRij) rijen.push(playerRij);
        });
    }

    for (const h of data.hardware || []) {
        const hwRij = rij(
            h.benaming || h.actie || "Hardware",
            h.merk,
            h.type,
            h.serienummer,
            [h.actie, h.macAddress].filter(Boolean).join(" · "),
            Boolean(h.benaming || h.actie)
        );
        if (hwRij) rijen.push(hwRij);
    }

    for (const { titel, blok } of audioBlokkenVoorPdf(data)) {
        (blok.spelerItems || []).forEach((item, index) => {
            const audioRij = rij(
                `${titel} — audiospeler ${index + 1}`,
                item.merk,
                item.type,
                item.sn
            );
            if (audioRij) rijen.push(audioRij);
        });
        (blok.versterkerItems || []).forEach((item, index) => {
            const audioRij = rij(
                `${titel} — versterker ${index + 1}`,
                item.merk,
                item.type,
                item.sn
            );
            if (audioRij) rijen.push(audioRij);
        });
        (blok.volumeregelaarItems || []).forEach((item, index) => {
            const audioRij = rij(
                `${titel} — volumeregelaar ${index + 1}`,
                item.merk,
                item.type,
                item.sn
            );
            if (audioRij) rijen.push(audioRij);
        });
    }

    for (const cells of materiaalSnTabelrijen(data.materialen)) {
        const materiaalRij = rij(
            cells[0] || "Materiaal",
            cells[2] || "",
            cells[3] || "",
            cells[4] || ""
        );
        if (materiaalRij) rijen.push(materiaalRij);
    }

    return rijen;
}
