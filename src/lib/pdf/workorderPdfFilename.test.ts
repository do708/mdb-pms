import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { werkbonPdfBestandsnaam } from "./workorderPdfFilename";

describe("werkbonPdfBestandsnaam", () => {
    it("bouwt herkenbare bestandsnaam", () => {
        const naam = werkbonPdfBestandsnaam({
            number: "WB-2026-00125",
            customerName: "PLUS Zwolle",
            locationTitle: "Filiaal Centrum",
            date: new Date(2026, 11, 17),
        });
        assert.equal(
            naam,
            "MDB_Werkbon_WB-2026-00125_PLUS_Zwolle_Filiaal_Centrum_17-12-2026.pdf"
        );
    });
});
