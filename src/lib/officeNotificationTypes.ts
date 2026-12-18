export type OfficeNotificationSoort =
    | "aanvraag"
    | "formulier"
    | "telaat"
    | "materiaal"
    | "planningsconflict"
    | "niet_gereed"
    | "projecturen"
    | "stagiaire"
    | "opnieuw_inplannen";

export interface OfficeNotification {
    id: string;
    soort: OfficeNotificationSoort;
    title: string;
    subtitle: string;
    href: string;
}

export const OFFICE_NOTIFICATION_LABEL: Record<
    OfficeNotificationSoort,
    string
> = {
    aanvraag: "Open aanvraag",
    formulier: "Formulier te behandelen",
    telaat: "Te laat invullen",
    materiaal: "Materiaal klaarzetten",
    planningsconflict: "Planningsconflict",
    niet_gereed: "Niet gereed",
    projecturen: "Projecturen vergeten",
    stagiaire: "Stagiair niet ingepland",
    opnieuw_inplannen: "Opnieuw inplannen",
};

export const OFFICE_NOTIFICATION_STYLE: Record<OfficeNotificationSoort, string> = {
    aanvraag: "bg-amber-100 text-amber-800",
    formulier: "bg-sky-100 text-sky-800",
    telaat: "bg-red-100 text-red-700",
    materiaal: "bg-orange-100 text-orange-800",
    planningsconflict: "bg-pink-100 text-[#d6007e]",
    niet_gereed: "bg-red-100 text-red-800",
    projecturen: "bg-violet-100 text-violet-800",
    stagiaire: "bg-teal-100 text-teal-800",
    opnieuw_inplannen: "bg-rose-100 text-rose-800",
};
