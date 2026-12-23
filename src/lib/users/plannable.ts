/** Monteurs plus admin/kantoor die extra in de planning mogen. */
export const PLANNABLE_USER_WHERE: {
    OR: Array<{ role: string } | { inPlanning: boolean }>;
} = {
    OR: [{ role: "engineer" }, { inPlanning: true }],
};
