import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

import { requireApiUser } from "@/lib/auth/guard";

import {
    assignedToEngineer,
    onlyArchivedWorkorders,
    onlyEngineerArchivedWorkorders,
    onlyArchivedForms
} from "@/lib/archive";



// Doorzoekbaar archief van afgeronde opdrachten en oudere formulieren.
// Filters (querystring): q (tekst), customer, engineer, from, to, type.

export async function GET(
    request:NextRequest
){


    const guard =
        await requireApiUser();


    if(!guard.ok){

        return guard.response;

    }


    try {


        const { searchParams } =
            new URL(request.url);


        const q =
            searchParams.get("q")?.trim() ?? "";

        const customer =
            searchParams.get("customer")?.trim() ?? "";

        const engineer =
            searchParams.get("engineer")?.trim() ?? "";

        const from =
            searchParams.get("from")?.trim() ?? "";

        const to =
            searchParams.get("to")?.trim() ?? "";

        const type =
            searchParams.get("type")?.trim() ?? "";


        const isEngineer =
            guard.user.role === "engineer";




        // ---------- Opdrachten ----------

        const workorderFilters:object[] = [
            isEngineer
            ?
            onlyEngineerArchivedWorkorders()
            :
            onlyArchivedWorkorders()
        ];


        if(isEngineer){
            workorderFilters.push(
                assignedToEngineer(guard.user.id)
            );
        }


        if(q){
            workorderFilters.push({
                OR:[
                    { title:{ contains:q, mode:"insensitive" } },
                    { number:{ contains:q, mode:"insensitive" } }
                ]
            });
        }


        if(customer){
            workorderFilters.push({
                OR:[
                    { customer:{ name:{ contains:customer, mode:"insensitive" } } },
                    { project:{ customer:{ name:{ contains:customer, mode:"insensitive" } } } }
                ]
            });
        }


        // Monteur-filter: alleen kantoor/admin. Monteurs zien altijd
        // uitsluitend hun eigen opdrachten (zie assignedToEngineer).
        if(engineer && !isEngineer){
            workorderFilters.push({
                assignedUser:{
                    name:{ contains:engineer, mode:"insensitive" }
                }
            });
        }


        if(from || to){
            const range:{ gte?:Date; lte?:Date } = {};
            if(from){ range.gte = new Date(from); }
            if(to){
                const end = new Date(to);
                end.setHours(23,59,59,999);
                range.lte = end;
            }
            workorderFilters.push({
                plannedDate:range
            });
        }




        const workorders =
            type === "formulier" || type === "project"
            ?
            []
            :
            await prisma.workorder.findMany({

                where:{
                    AND:workorderFilters
                },

                orderBy:{
                    updatedAt:"desc"
                },

                include:{
                    customer:true,
                    project:{
                        include:{ customer:true }
                    },
                    assignedUser:true
                },

                take:200

            });




        // ---------- Formulieren ----------

        const formFilters:object[] = [
            onlyArchivedForms()
        ];


        if(isEngineer){
            formFilters.push({
                userId:guard.user.id
            });
        }


        if(q){
            formFilters.push({
                title:{ contains:q, mode:"insensitive" }
            });
        }


        // Monteur-filter op formulieren: alleen kantoor/admin
        if(engineer && !isEngineer){
            formFilters.push({
                user:{
                    name:{ contains:engineer, mode:"insensitive" }
                }
            });
        }


        if(from || to){
            const range:{ gte?:Date; lte?:Date } = {};
            if(from){ range.gte = new Date(from); }
            if(to){
                const end = new Date(to);
                end.setHours(23,59,59,999);
                range.lte = end;
            }
            formFilters.push({
                createdAt:range
            });
        }




        // Als er op opdrachtgever gefilterd wordt, tonen we geen
        // formulieren (die hebben geen opdrachtgever).
        const forms =
            isEngineer || type === "werkbon" || customer
            ?
            []
            :
            await prisma.formSubmission.findMany({

                where:{
                    AND:formFilters
                },

                orderBy:{
                    createdAt:"desc"
                },

                include:{
                    user:{
                        select:{ name:true }
                    }
                },

                take:200

            });




        const projectFilters: object[] = [{ status: "afgerond" }];

        if (q) {
            projectFilters.push({
                OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { number: { contains: q, mode: "insensitive" } },
                    { location: { contains: q, mode: "insensitive" } },
                ],
            });
        }

        if (customer) {
            projectFilters.push({
                customer: {
                    name: { contains: customer, mode: "insensitive" },
                },
            });
        }

        if (from || to) {
            const range: { gte?: Date; lte?: Date } = {};
            if (from) {
                range.gte = new Date(from);
            }
            if (to) {
                const end = new Date(to);
                end.setHours(23, 59, 59, 999);
                range.lte = end;
            }
            projectFilters.push({ updatedAt: range });
        }

        const projects =
            isEngineer || type === "formulier" || type === "werkbon"
                ? []
                : await prisma.project.findMany({
                      where: { AND: projectFilters },
                      orderBy: { updatedAt: "desc" },
                      include: {
                          customer: { select: { id: true, name: true } },
                      },
                      take: 200,
                  });

        return NextResponse.json({
            workorders,
            forms,
            projects,
        });


    } catch(error){


        console.error(
            "ARCHIVE ERROR",
            error
        );


        return NextResponse.json(

            {
                error:"Archief ophalen mislukt"
            },

            {
                status:500
            }

        );


    }


}
