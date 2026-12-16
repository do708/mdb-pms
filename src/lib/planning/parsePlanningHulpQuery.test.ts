import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePlanningHulpText } from "./parsePlanningHulpQuery";

describe("parsePlanningHulpText", () => {
    it("2 man voor 2 dagen", () => {
        const q = parsePlanningHulpText(
            "Ik zoek 2 man voor 2 dagen, zo snel mogelijk."
        );
        assert.ok(q);
        assert.equal(q.aantalPersonen, 2);
        assert.equal(q.duurUren, 16);
    });

    it("1 man voor 2 uurtjes", () => {
        const q = parsePlanningHulpText(
            "Wanneer heb ik plek voor 1 man voor 2 uurtjes?"
        );
        assert.ok(q);
        assert.equal(q.aantalPersonen, 1);
        assert.equal(q.duurUren, 2);
    });

    it("2 man voor 2 weken", () => {
        const q = parsePlanningHulpText(
            "Eerst mogelijke ruimte voor 2 man voor 2 weken."
        );
        assert.ok(q);
        assert.equal(q.aantalPersonen, 2);
        assert.equal(q.duurUren, 80);
    });
});
