import { EVALUE8_SECTIES } from "@/lib/workorders/evalue8Formulier";
import {
    heeftGroep,
    heeftModule,
    isPlusIntakeWerkbon,
    toonChecklist,
    type OpleverModule,
} from "@/lib/workorders/opleverModules";
import { plusIntakeOntbrekendeLocatiefoto } from "@/lib/workorders/plusIntakePlaatsbepaling";
import { ontbrekendeVideowallPanelen } from "@/lib/workorders/videowallPanelen";
import {
    ontbrekendeKioskKenmerken,
    ontbrekendeMateriaalSerienummers,
    ontbrekendeMediaplayerKenmerken,
    type OpleverData,
} from "@/types/oplever";
import {
    ontbrekendeSchermKenmerken,
    schermVerplichteVeldenCompleet,
} from "@/types/installatieRuimtes";

export type OpleverVeldFout = {
    field: string;
    message: string;
};

export function scrollNaarOpleverVeld(field: string) {
    if (typeof document === "undefined") {
        return;
    }

    const el = document.querySelector(
        `[data-oplever-field="${CSS.escape(field)}"]`
    );

    if (!(el instanceof HTMLElement)) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
    }

    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("ring-2", "ring-red-500", "ring-offset-2");
    window.setTimeout(() => {
        el.classList.remove("ring-2", "ring-red-500", "ring-offset-2");
    }, 2600);
}

export function eersteOntbrekendeOpleverVeld(
    data: OpleverData,
    modules: readonly string[]
): OpleverVeldFout | null {
    const mods = modules as OpleverModule[];

    if (heeftGroep(mods, "schermen")) {
        for (const ruimte of data.installatie.ruimtes) {
            for (const scherm of ruimte.schermen) {
                if (!schermVerplichteVeldenCompleet(scherm)) {
                    return {
                        field: `scherm-${scherm.id}`,
                        message:
                            ontbrekendeSchermKenmerken(
                                data.installatie.ruimtes
                            )
                            || "Vul de verplichte schermgegevens in.",
                    };
                }
            }
        }
    }

    if (heeftGroep(mods, "videowall")) {
        const videowallFout = ontbrekendeVideowallPanelen(
            data.installatie.videowallPerType,
            data.installatie.videowallVelden,
            data.installatie.videowallItemsPerType
        );
        if (videowallFout) {
            return { field: "videowall", message: videowallFout };
        }
    }

    if (heeftGroep(mods, "kiosk")) {
        const kioskFout = ontbrekendeKioskKenmerken(
            data.installatie.kioskBlokken
        );
        if (kioskFout) {
            return {
                field: "kiosk",
                message: kioskFout,
            };
        }
    }

    if (heeftGroep(mods, "mediaplayers")) {
        const playerFout = ontbrekendeMediaplayerKenmerken(
            data.installatie.mediaplayersItemsPerType,
            data.installatie.mediaplayersPerType,
            data.installatie.aantalMediaplayers
        );
        if (playerFout) {
            return { field: "mediaplayers", message: playerFout };
        }
    }

    if (heeftModule(mods, "evalue8")) {
        for (const sectie of EVALUE8_SECTIES) {
            for (const regel of sectie.regels) {
                const item = data.evalue8[regel.key];
                if (item?.aan && !String(item.aantal || "").trim()) {
                    return {
                        field: `evalue8-${regel.key}`,
                        message:
                            regel.invoer === "uren"
                                ? `Vul het aantal gewerkte uren in bij ${regel.naam}.`
                                : `Vul het aantal in bij ${regel.naam}.`,
                    };
                }
            }
        }

        if (data.evalue8SparePlayer === null) {
            return {
                field: "evalue8-spare",
                message:
                    "Geef aan of er reserveapparatuur is geïnstalleerd.",
            };
        }

        if (data.evalue8SparePlayer === true) {
            const heeftType = [
                data.evalue8SpareBtr5,
                data.evalue8SpareGd,
                data.evalue8SpareKiosk156,
                data.evalue8SpareKiosk21,
            ].some((v) => String(v || "").trim());
            if (!heeftType) {
                return {
                    field: "evalue8-spare-type",
                    message:
                        "Kies welk type reserveapparatuur is geïnstalleerd en vul het aantal in.",
                };
            }
            if (data.evalue8SpareMelding === null) {
                return {
                    field: "evalue8-spare-melding",
                    message:
                        "Geef aan of de installatie van de reserveapparatuur is gemeld bij eValue8.",
                };
            }
        }
    }

    if (isPlusIntakeWerkbon(mods)) {
        if (!(data.plusIntake?.fotoEntreeUrl || "").trim()) {
            return {
                field: "plus-foto-entree",
                message: "Foto winkel - Entree is verplicht.",
            };
        }
        const locatiefoto = plusIntakeOntbrekendeLocatiefoto(data.plusIntake);
        if (locatiefoto) {
            return locatiefoto;
        }
        return null;
    }

    const snFout = ontbrekendeMateriaalSerienummers(data);
    if (snFout) {
        return { field: "materiaal-serienummers", message: snFout };
    }

    if (toonChecklist(mods)) {
        const cl = data.checklist;
        if (cl.werkendOpgeleverd === null) {
            return {
                field: "checklist-werkend",
                message: "Beantwoord: is de installatie werkend opgeleverd?",
            };
        }
        if (cl.lichtnetSchakelbaar === null) {
            return {
                field: "checklist-lichtnet",
                message:
                    "Beantwoord: is de hardware aangesloten op het lichtnet?",
            };
        }
        if (cl.wifiVanToepassing === null) {
            return {
                field: "checklist-wifi",
                message: "Beantwoord: is WiFi van toepassing?",
            };
        }
        if (!cl.remoteServices) {
            return {
                field: "checklist-remote",
                message: "Beantwoord de vraag over Remote Services.",
            };
        }
        if (cl.remoteServices === "Ja" && !cl.remoteServicesVerbinding) {
            return {
                field: "checklist-remote-verbinding",
                message: "Kies de verbinding voor Remote Services.",
            };
        }
        if (
            cl.remoteServices === "Ja"
            && cl.remoteServicesVerbinding === "WiFi"
            && cl.remoteServicesWifiAdapter === null
        ) {
            return {
                field: "checklist-remote-wifi",
                message: "Geef aan of er een wifi-adapter is geplaatst.",
            };
        }
        if (cl.afvalverwijdering === null) {
            return {
                field: "checklist-afval",
                message: "Beantwoord: afvalverwijdering?",
            };
        }
    }

    const gereed = data.afronding.werkzaamhedenGereed;
    if (gereed !== "gereed" && gereed !== "niet_gereed") {
        return {
            field: "afronding-gereed",
            message: "Geef aan of de werkzaamheden gereed zijn.",
        };
    }
    if (
        gereed === "niet_gereed"
        && !data.afronding.nietGereedOmschrijving.trim()
    ) {
        return {
            field: "afronding-niet-gereed",
            message:
                "Vul in wat er nog moet gebeuren bij werkzaamheden niet gereed.",
        };
    }

    return null;
}
