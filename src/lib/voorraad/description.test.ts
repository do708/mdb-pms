import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { uniqueStockDescription } from "./description";

describe("uniqueStockDescription", () => {
    it("houdt alleen kenmerken over die niet al in merk, type of serienummer staan", () => {
        assert.equal(
            uniqueStockDescription(
                "LH65QMCEBGCXEN 8806094973945 Samsung LH65QMCEBGCXEN 2 2",
                {
                    brand: "Samsung",
                    type: "LH65QMCEBGCXEN",
                    serialNumber: "OQR4HNEL800789",
                }
            ),
            "8806094973945"
        );
        assert.equal(
            uniqueStockDescription(
                "7045000 Vogels PFW 4500 Muurbeugel vesa 400x400 full 2 2",
                {
                    brand: "Vogel's",
                    type: "PFW 4500",
                }
            ),
            "7045000 Muurbeugel vesa 400x400 full"
        );
    });
});
