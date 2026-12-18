import {
    crewLineFromPeople,
    type JobCrewPerson,
} from "@/lib/planning/jobCrew";

export type ProjectEventLike = {
    projectId?: string | null;
    title?: string | null;
    notes?: string | null;
    assignedUserId?: string | null;
    assignedUser?: { id?: string | null; name?: string | null } | null;
    project?: {
        name?: string | null;
        location?: string | null;
        plaats?: string | null;
        customer?: { name?: string | null; color?: string | null } | null;
    } | null;
};

export function isProjectPlanEvent(ev: ProjectEventLike): boolean {
    return Boolean(ev.projectId);
}

/** Zelfde infovelden als een gewone klus op de planning. */
export function projectEventCardFields(ev: ProjectEventLike): {
    customer: string;
    locatie: string;
    plaats: string | null;
    color: string;
} | null {
    if (!isProjectPlanEvent(ev)) {
        return null;
    }

    const customer =
        ev.project?.customer?.name?.trim() || "Onbekende klant";
    const locatie = (
        ev.project?.name?.trim() ||
        ev.project?.location?.trim() ||
        ev.title?.trim() ||
        "Project"
    );
    const plaats = ev.project?.plaats?.trim() || null;
    const color = ev.project?.customer?.color || "#2563eb";

    return { customer, locatie, plaats, color };
}

export function projectEventCrewLine(
    sameDayEvents: ProjectEventLike[],
    projectId: string,
    viewerId?: string | null,
    compact = false
): { solo: boolean; text: string } {
    const people: JobCrewPerson[] = [];
    const seen = new Set<string>();

    for (const ev of sameDayEvents) {
        if (ev.projectId !== projectId) continue;
        const id = ev.assignedUser?.id || ev.assignedUserId || "";
        const name = (ev.assignedUser?.name || "").trim();
        if (!id || !name || seen.has(id)) continue;
        seen.add(id);
        people.push({ id, name });
    }

    return crewLineFromPeople(people, viewerId, compact);
}
