export function customerAppUrl() {
    return (
        process.env.NEXT_PUBLIC_APP_URL || "https://pms.mdb-networks.nl"
    ).replace(/\/$/, "");
}

export function customerAanvraagUrl(token: string) {
    return `${customerAppUrl()}/aanvraag?client_id=${token}`;
}

export function customerVoorraadUrl(token: string) {
    return `${customerAppUrl()}/voorraad?client_id=${token}`;
}
