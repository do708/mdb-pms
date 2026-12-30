import { eersteOntbrekendeOpleverVeld } from "@/lib/workorders/opleverVerplichteVelden";
import type { OpleverData } from "@/types/oplever";
import { heeftModule } from "@/lib/workorders/opleverModules";

export type WerkbonAfrondControle = {
    errors: string[];
    warnings: string[];
};

export function werkbonAfrondControle(input: {
    opleverData: OpleverData | null;
    modules: readonly string[];
    customerName?: string | null;
    executionDate?: Date | string | null;
    plannedDate?: Date | string | null;
    engineerName?: string | null;
    extraEngineerNames?: string[];
    signatureUrl?: string | null;
    signedBy?: string | null;
    photoCount?: number;
}): WerkbonAfrondControle {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!(input.customerName || "").trim() || input.customerName === "Onbekende opdrachtgever") {
        errors.push("Opdrachtgever ontbreekt.");
    }

    const datum = input.executionDate || input.plannedDate;
    if (!datum) {
        errors.push("Uitvoeringsdatum ontbreekt.");
    }

    const monteurs = [
        input.engineerName,
        ...(input.extraEngineerNames ?? []),
    ].filter((naam) => (naam || "").trim());
    if (monteurs.length === 0) {
        errors.push("Er is geen uitvoerende monteur gekoppeld.");
    }

    if (input.opleverData) {
        const ontbrekend = eersteOntbrekendeOpleverVeld(
            input.opleverData,
            input.modules
        );
        if (ontbrekend) {
            errors.push(ontbrekend.message);
        }

            if (heeftModule(input.modules, "uren")) {
            const t = input.opleverData.tarief;
            const heeftUren = [
                t.urenMonteur1,
                t.urenMonteur2,
                t.urenMonteur3,
                t.urenMonteur4,
            ].some((u) => (u || "").trim());
            if (!heeftUren) {
                errors.push("Urenregistratie is aangevinkt maar nog niet ingevuld.");
            }
        }
    }

    const heeftHandtekening = Boolean(
        (input.signatureUrl || "").trim()
        || (input.signedBy || "").trim()
        || (input.opleverData?.afronding.handtekening || "").trim()
        || (input.opleverData?.afronding.contactpersoon || "").trim()
    );
    if (!heeftHandtekening) {
        warnings.push("Handtekening van de opdrachtgever ontbreekt.");
    }

    if (
        (input.photoCount ?? 0) === 0
        && !heeftModule(input.modules, "plus_intake")
    ) {
        warnings.push("Er zijn nog geen foto's toegevoegd.");
    }

    return { errors, warnings };
}
