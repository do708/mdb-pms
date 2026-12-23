import { pageTitle } from "@/lib/metadata";

export const metadata = pageTitle("Voorraadlijst");

export default function Layout({
    children,
}: {
    children: React.ReactNode;
}) {
    return children;
}
