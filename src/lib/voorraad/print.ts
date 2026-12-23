/** Afdruk zonder querystring in de browser-voettekst. */
export function printVoorraadlijst() {
    const prevTitle = document.title;
    const prevHref = window.location.href;
    document.title = "Voorraadlijst";
    window.history.replaceState(null, "", window.location.pathname);

    const restore = () => {
        document.title = prevTitle;
        window.history.replaceState(null, "", prevHref);
        window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
}
