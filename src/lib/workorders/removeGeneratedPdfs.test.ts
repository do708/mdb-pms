import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isGeneratedWorkorderPdf } from "./removeGeneratedPdfs";

describe("isGeneratedWorkorderPdf", () => {
    const number = "WB-2026-00125";

    it("herkent MDB_Werkbon-naam en timestamped supabase-pad", () => {
        assert.equal(
            isGeneratedWorkorderPdf(
                "MDB_Werkbon_WB-2026-00125_PLUS_17-12-2026.pdf",
                "https://x.supabase.co/storage/v1/object/public/workorder-files/workorders/WB-2026-00125-2026-12-24-16-49-01.pdf",
                number
            ),
            true
        );
    });

    it("herkent WORKORDER_PDF type", () => {
        assert.equal(
            isGeneratedWorkorderPdf(
                "iets.pdf",
                "nas:/mdb-pms/werkbonnen/WB-2026-00125/WB-2026-00125.pdf",
                number,
                "WORKORDER_PDF"
            ),
            true
        );
    });

    it("laat echte bijlagen staan", () => {
        assert.equal(
            isGeneratedWorkorderPdf(
                "plattegrond.pdf",
                "https://x.supabase.co/storage/v1/object/public/workorder-files/workorders/bijlagen/plattegrond.pdf",
                number
            ),
            false
        );
    });
});
