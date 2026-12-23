import type { NextAuthConfig } from "next-auth";

/**
 * Edge-veilige config: GEEN Prisma, GEEN bcrypt hier.
 * Deze wordt gebruikt door src/proxy.ts (middleware runtime).
 */
export const authConfig = {
    trustHost: true,
    pages: {
        signIn: "/login",
    },

    session: {
        strategy: "jwt",
        maxAge: 60 * 60 * 8, // 8 uur werkdag
    },

    // Providers worden toegevoegd in src/auth.ts
    providers: [],

    callbacks: {
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id as string;
                token.role = user.role;
            }
            return token;
        },

        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
                session.user.role = token.role as string;
            }
            return session;
        },

        /**
         * Draait in de proxy (middleware) bij ELKE request die matcht.
         * false  -> NextAuth redirect zelf naar /login
         * true   -> doorlaten
         * Response -> eigen redirect
         */
        authorized({ auth, request }) {
            const { pathname } = request.nextUrl;
            const user = auth?.user;

            // Publiek
            if (
                pathname === "/login" ||
                pathname.startsWith("/api/auth") ||
                // Publiek aanvraagportaal: beveiligd via de unieke token in de
                // URL, dus geen login vereist. Let op: alleen de publieke
                // token- en upload-endpoints, niet /api/aanvragen (dashboard).
                pathname === "/aanvraag" ||
                pathname.startsWith("/api/aanvraag/") ||
                pathname === "/voorraad" ||
                pathname.startsWith("/api/voorraad/") ||
                pathname.startsWith("/rooster") ||
                pathname.startsWith("/api/rooster/") ||
                // Publieke QR-statuspagina + read-only API
                pathname.startsWith("/asset/") ||
                pathname.startsWith("/api/asset/") ||
                // Vercel Cron: auth via CRON_SECRET in de route zelf
                pathname.startsWith("/api/cron/")
            ) {
                // Al ingelogd? Niet nog een keer het loginscherm tonen.
                if (user && pathname === "/login") {
                    return Response.redirect(new URL("/", request.nextUrl));
                }
                return true;
            }

            if (!user) {
                // API's krijgen JSON, geen HTML-redirect
                if (pathname.startsWith("/api")) {
                    return new Response(
                        JSON.stringify({ error: "Niet ingelogd" }),
                        {
                            status: 401,
                            headers: { "Content-Type": "application/json" },
                        }
                    );
                }
                return false; // -> /login
            }

            const role = user.role;

            // API's: ingelogd zijn is hier genoeg.
            // De rolcontrole gebeurt in de route zelf (requireApiRole),
            // anders breken de fetch-calls uit de monteuromgeving.
            if (pathname.startsWith("/api")) {
                return true;
            }

            // Landingspagina: stuur door op basis van rol
            if (pathname === "/") {
                const target =
                    role === "engineer" ? "/engineer" : "/dashboard";
                return Response.redirect(new URL(target, request.nextUrl));
            }

            // Monteur: eigen omgeving + de gedeelde pagina's.
            // De API's filteren daar al op eigen opdrachten.
            if (role === "engineer") {

                // Opdracht-detail: naar de monteursversie van de pagina
                const workorderDetail =
                    pathname.match(/^\/workorders\/([^/]+)$/);

                if (workorderDetail && workorderDetail[1] !== "new") {
                    return Response.redirect(
                        new URL(
                            `/engineer/workorders/${workorderDetail[1]}`,
                            request.nextUrl
                        )
                    );
                }

                const allowed = [
                    "/engineer",
                    "/workorders",
                    "/projects",
                    "/planning",
                    "/notes",
                    "/forms",
                    "/archive",
                    "/settings",
                    "/gereedschap",
                ];

                if (allowed.some((p) => pathname.startsWith(p))) {
                    return true;
                }

                return Response.redirect(new URL("/engineer", request.nextUrl));
            }

            if (role === "magazijn") {
                const allowed = [
                    "/dashboard",
                    "/planning",
                    "/pakbonnen",
                    "/settings",
                    "/gereedschap",
                ];

                if (allowed.some((p) => pathname.startsWith(p))) {
                    return true;
                }

                return Response.redirect(
                    new URL("/dashboard", request.nextUrl)
                );
            }

            // Gebruikersbeheer: admin volledig, kantoor wachtwoorden resetten.
            // /settings is de eigen profielpagina en mag voor iedereen.
            if (pathname.startsWith("/users")) {
                if (role === "admin") {
                    return true;
                }
                if (role === "office") {
                    if (
                        pathname.startsWith("/users/new")
                    ) {
                        return Response.redirect(
                            new URL("/users", request.nextUrl)
                        );
                    }
                    return true;
                }
                return Response.redirect(
                    new URL("/dashboard", request.nextUrl)
                );
            }

            // admin + office: rest is toegestaan
            return true;
        },
    },
} satisfies NextAuthConfig;
