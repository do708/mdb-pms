import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePakbonText } from "./parsePakbon";

describe("parsePakbonText", () => {
    it("maakt van 40 schermen 40 artikelen met merk, type en serienummer", () => {
        const serials = Array.from(
            { length: 40 },
            (_, i) => `SN55QM${String(i + 1).padStart(4, "0")}`
        );
        const text = [
            "Pakbon",
            "40 x Samsung QM55C",
            "Serienummers:",
            ...serials,
        ].join("\n");

        const items = parsePakbonText(text);
        assert.equal(items.length, 40);
        assert.equal(items[0].brand, "Samsung");
        assert.match(items[0].type, /QM55C/);
        assert.equal(items[0].serialNumber, "SN55QM0001");
        assert.equal(items[39].serialNumber, "SN55QM0040");
        assert.equal(items[0].quantity, 1);
    });

    it("leest gelabelde serienummers per regel", () => {
        const items = parsePakbonText(
            [
                "LG 55UH5Q-E",
                "S/N: ABC123456",
                "S/N: ABC123457",
            ].join("\n")
        );
        assert.equal(items.length, 2);
        assert.equal(items[0].brand, "LG");
        assert.equal(items[1].serialNumber, "ABC123457");
    });

    it("leest een Lydis-pakbon en negeert de bankfooter", () => {
        const items = parsePakbonText(
            [
                "Artikel EAN-code Omschrijving / Serienummer Besteld Backorder Levering",
                "LH65QMCEBGCXEN 8806094973945 Samsung LH65QMCEBGCXEN 2 2",
                "OQR4HNEL800789",
                "OOR4HNEL800786",
                "LH43QMCEPGCXEN 8806095205014 Samsung LH43QMCEPGCXEN 1 1",
                "OS6DHNDLA01093",
                "7045000 Vogels PFW 4500 Muurbeugel vesa 400x400 full 2 2",
                "Ridderkerk Wommelgem | ABNAMRO Bank | BTWNederland",
                "IBAN: NL81INGB 0682756342",
                "BIC: INGBNL2A",
            ].join("\n")
        );
        assert.equal(items.length, 4);
        assert.equal(items[0].brand, "Samsung");
        assert.equal(items[0].type, "LH65QMCEBGCXEN");
        assert.equal(items[0].serialNumber, "OQR4HNEL800789");
        assert.equal(items[2].serialNumber, "OS6DHNDLA01093");
        assert.equal(items[3].brand, "Vogel's");
        assert.match(items[3].type, /PFW 4500/);
        assert.equal(items[3].quantity, 2);
        assert.equal(items[3].serialNumber, "");
        assert.equal(items[0].description, "8806094973945");
        assert.equal(items[3].description, "7045000 Muurbeugel vesa 400x400 full");
    });

    it("leest Biamp-regels met artikelcode en serienummers", () => {
        const items = parsePakbonText(
            [
                "Artikel EAN-code Omschrijving / Serienummer Besteld Backorder Levering",
                "9111554900 Biamp CM6E 2 2",
                "9120662900 Biamp MAGO 10 10",
                "00662012260053",
                "00662012260243",
                "00662012260290",
                "00662012260246",
                "00662012260283",
                "00662012260288",
                "00662012260218",
                "00662012260264",
                "00662012260063",
                "00662012260158",
                "VERZEND-5000 Verzendkosten Order tot 1,00 1,00",
                "5000 EURO",
                "9111554900 Biamp CM6E 38 38",
                "Ridderkerk Wommelgem | ABNAMRO Bank | BTW Nederland",
            ].join("\n")
        );
        const cm6e = items.filter((item) => item.type === "CM6E");
        const mago = items.filter((item) => item.type === "MAGO");
        assert.equal(cm6e.reduce((sum, item) => sum + item.quantity, 0), 40);
        assert.equal(mago.length, 10);
        assert.equal(mago[0].brand, "Biamp");
        assert.equal(mago[0].serialNumber, "00662012260053");
        assert.equal(mago[0].articleCode, "9120662900");
        assert.equal(
            items.some((item) => /verzend|euro/i.test(item.type + item.serialNumber)),
            false
        );
    });
});
