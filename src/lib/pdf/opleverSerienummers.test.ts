import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeOpleverData } from "@/types/oplever";
import { alleOpleverSerienummers } from "./opleverSerienummers";

describe("alleOpleverSerienummers", () => {
    it("neemt LED-controller en player-serienummers mee", () => {
        const data = mergeOpleverData({
            installatie: {
                videowallItemsPerType: {
                    led_montage: [
                        {
                            type: "LED",
                            locatie: "Entree",
                            playerMerk: "BrightSign",
                            playerType: "LS425",
                            playerSerienummer: "PLAYER-88",
                            controllerMerk: "NovaStar",
                            controllerType: "MCTRL",
                            controllerSerienummer: "CTRL-12",
                        },
                    ],
                },
            },
        });
        const rijen = alleOpleverSerienummers(data);
        const sns = rijen.map((rij) => rij.serienummer);
        assert.ok(sns.includes("PLAYER-88"));
        assert.ok(sns.includes("CTRL-12"));
    });

    it("neemt mediaplayer-serienummers mee zonder apart aantalveld", () => {
        const data = mergeOpleverData({
            installatie: {
                mediaplayersItemsPerType: {
                    montage: [
                        {
                            merk: "IAdea",
                            type: "XDS",
                            serienummer: "IA-9",
                            mac: "",
                            locatie: "Bar",
                        },
                    ],
                },
            },
        });
        const rijen = alleOpleverSerienummers(data);
        assert.equal(rijen.some((rij) => rij.serienummer === "IA-9"), true);
    });

    it("toont hardware met benaming ook zonder serienummer", () => {
        const data = mergeOpleverData({
            hardware: [
                {
                    actie: "Geïnstalleerd",
                    benaming: "Controller",
                    merk: "NovaStar",
                    type: "MCTRL",
                    serienummer: "",
                    macAddress: "",
                },
            ],
        });
        const rijen = alleOpleverSerienummers(data);
        assert.equal(rijen.length, 1);
        assert.equal(rijen[0].onderdeel, "Controller");
        assert.equal(rijen[0].serienummer, "");
        assert.equal(rijen[0].merk, "NovaStar");
    });
});
