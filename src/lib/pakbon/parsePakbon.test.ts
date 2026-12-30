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
});
