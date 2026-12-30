import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeOpleverData } from "@/types/oplever";
import { emptyRuimte, emptyScherm } from "@/types/installatieRuimtes";
import { uitgevoerdeWerkzaamhedenSamenvatting } from "./werkzaamhedenOverzicht";

describe("uitgevoerdeWerkzaamhedenSamenvatting", () => {
    it("vat schermen samen als installatie", () => {
        const ruimte = emptyRuimte();
        ruimte.actie = "nieuw";
        ruimte.schermen = [emptyScherm(0), emptyScherm(1)].map((s, i) => ({
            ...s,
            formaat: '55"',
            locatie: `Plek ${i + 1}`,
        }));
        const data = mergeOpleverData({
            installatie: { ruimtes: [ruimte] },
        });
        assert.equal(
            uitgevoerdeWerkzaamhedenSamenvatting(data),
            "Installatie van 2 schermen"
        );
    });
});
