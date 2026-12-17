import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    computeQrSheetLayout,
    uniqueAssetIds,
} from "./qrSheetLayout";

describe("qrSheetLayout", () => {
    it("verwijdert dubbele asset-id's", () => {
        assert.deepEqual(uniqueAssetIds(["a", "a", "b", ""]), ["a", "b"]);
    });

    it("past 40×40 op A4 staand met 10 mm marge en 2 mm gap", () => {
        const layout = computeQrSheetLayout({
            landscape: false,
            stickerWidthMm: 40,
            stickerHeightMm: 40,
            marginMm: 10,
            gapMm: 2,
            copies: 1,
            startRow: 1,
            startCol: 1,
            assetIds: Array.from({ length: 24 }, (_, i) => `id-${i}`),
        });
        assert.equal(layout.cols, 4);
        assert.equal(layout.rows, 6);
        assert.equal(layout.perPage, 24);
        assert.equal(layout.pageCount, 1);
        assert.equal(layout.stickerCount, 24);
    });

    it("houdt startpositie aan en splitst over pagina's", () => {
        const layout = computeQrSheetLayout({
            landscape: false,
            stickerWidthMm: 40,
            stickerHeightMm: 40,
            marginMm: 10,
            gapMm: 2,
            copies: 2,
            startRow: 1,
            startCol: 3,
            assetIds: ["x", "x", "y"],
        });
        assert.equal(layout.skip, 2);
        assert.equal(layout.uniqueAssets, 2);
        assert.equal(layout.stickerCount, 4);
        assert.equal(layout.pages[0][0], null);
        assert.equal(layout.pages[0][1], null);
        assert.equal(layout.pages[0][2], "x");
        assert.equal(layout.pages[0][3], "x");
        assert.equal(layout.pages[0][4], "y");
        assert.equal(layout.pages[0][5], "y");
    });
});
