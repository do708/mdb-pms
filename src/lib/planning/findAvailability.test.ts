import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    busyFromWorkorder,
    findAvailability,
    isAmsterdamWorkdayIso,
} from "./findAvailability";
import { amsterdamLocalToDate } from "../datetime/amsterdam";

const jan = {
    id: "jan",
    name: "Jan",
    staffKind: "monteur",
};
const piet = {
    id: "piet",
    name: "Piet",
    staffKind: "monteur",
};

describe("findAvailability", () => {
    it("slaat het weekend over", () => {
        assert.equal(isAmsterdamWorkdayIso("2026-12-18"), true); // vr
        assert.equal(isAmsterdamWorkdayIso("2026-12-19"), false); // za
        assert.equal(isAmsterdamWorkdayIso("2026-12-20"), false); // zo
        assert.equal(isAmsterdamWorkdayIso("2026-12-21"), true); // ma
    });

    it("vindt gat na een volle dag", () => {
        const now = amsterdamLocalToDate("2026-12-16", "18:00"); // wo na werktijd
        const busy = busyFromWorkorder({
            assignedUserId: "jan",
            plannedDate: amsterdamLocalToDate("2026-12-17", "08:00"),
            plannedEndDate: amsterdamLocalToDate("2026-12-17", "16:00"),
        });
        const extraBusy = busyFromWorkorder({
            assignedUserId: "piet",
            plannedDate: amsterdamLocalToDate("2026-12-17", "08:00"),
            plannedEndDate: amsterdamLocalToDate("2026-12-17", "16:00"),
        });
        const options = findAvailability({
            aantalPersonen: 2,
            duurUren: 16,
            staff: [jan, piet],
            busy: [...busy, ...extraBusy],
            now,
            limit: 3,
        });
        assert.ok(options.length >= 1);
        assert.equal(options[0].dates[0], "2026-12-18");
        assert.ok(options[0].userIds.includes("jan"));
        assert.ok(options[0].userIds.includes("piet"));
    });

    it("neemt inleners niet mee", () => {
        const now = amsterdamLocalToDate("2026-12-16", "07:00");
        const options = findAvailability({
            aantalPersonen: 1,
            duurUren: 2,
            staff: [
                jan,
                { id: "zzp", name: "Kees", staffKind: "inlener" },
            ],
            busy: busyFromWorkorder({
                assignedUserId: "jan",
                plannedDate: amsterdamLocalToDate("2026-12-16", "08:00"),
                plannedEndDate: amsterdamLocalToDate("2026-12-16", "16:00"),
            }),
            now,
            limit: 1,
        });
        assert.ok(options.length >= 1);
        assert.equal(options[0].userIds.includes("zzp"), false);
        assert.equal(options[0].dates[0], "2026-12-17");
        assert.deepEqual(options[0].userIds, ["jan"]);
    });

    it("telt extraEngineer als bezet", () => {
        const now = amsterdamLocalToDate("2026-12-16", "07:00");
        const busy = busyFromWorkorder({
            assignedUserId: "jan",
            extraUserIds: ["piet"],
            plannedDate: amsterdamLocalToDate("2026-12-16", "08:00"),
            plannedEndDate: amsterdamLocalToDate("2026-12-16", "10:00"),
        });
        const options = findAvailability({
            aantalPersonen: 1,
            duurUren: 2,
            staff: [jan, piet],
            busy,
            now,
            limit: 1,
        });
        assert.ok(options.length >= 1);
        assert.equal(options[0].dates[0], "2026-12-16");
        assert.equal(options[0].startTime, "10:00");
    });

    it("plant nooit voorbij 16:00", () => {
        const now = amsterdamLocalToDate("2026-12-16", "14:00");
        const late = findAvailability({
            aantalPersonen: 1,
            duurUren: 3,
            staff: [jan],
            busy: [],
            now,
            limit: 3,
        });
        assert.ok(late.length >= 1);
        assert.equal(late[0].dates[0], "2026-12-17");
        for (const opt of late) {
            assert.ok(opt.endTime <= "16:00", opt.endTime);
            assert.ok(opt.startTime >= "08:00", opt.startTime);
        }

        const fits = findAvailability({
            aantalPersonen: 1,
            duurUren: 2,
            staff: [jan],
            busy: [],
            now,
            limit: 1,
        });
        assert.equal(fits[0].dates[0], "2026-12-16");
        assert.equal(fits[0].startTime, "14:00");
        assert.equal(fits[0].endTime, "16:00");
    });

    it("zonder eindtijd is een werkdag tot 16:00 bezet", () => {
        const now = amsterdamLocalToDate("2026-12-16", "07:00");
        const options = findAvailability({
            aantalPersonen: 1,
            duurUren: 2,
            staff: [jan],
            busy: busyFromWorkorder({
                assignedUserId: "jan",
                plannedDate: amsterdamLocalToDate("2026-12-16", "08:00"),
            }),
            now,
            limit: 1,
        });
        assert.equal(options[0].dates[0], "2026-12-17");
        assert.equal(options[0].startTime, "08:00");
    });
});
