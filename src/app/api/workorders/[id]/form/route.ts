import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

import { requireWorkorderAccess } from "@/lib/auth/guard";

import {
    mergeOpleverData,
    ontbrekendeMateriaalSerienummers,
    ontbrekendeKioskKenmerken,
    ontbrekendeMediaplayerKenmerken
} from "@/types/oplever";
import { ontbrekendeSchermKenmerken } from "@/types/installatieRuimtes";
import { ontbrekendeVideowallPanelen } from "@/lib/workorders/videowallPanelen";
import { heeftGroep, modulesVanWerkbon } from "@/lib/workorders/opleverModules";



export async function PUT(
    request:Request,
    context:{
        params:Promise<{
            id:string;
        }>
    }
){


    try {


        const { id } =
            await context.params;


        const guard =
            await requireWorkorderAccess(id);


        if(!guard.ok){

            return guard.response;

        }




        const body =
            await request.json();


        // Normaliseren zodat er nooit rommel in de database komt
        const formData =
            mergeOpleverData(
                body.formData
            );

        const bestaande = await prisma.workorder.findUnique({
            where: { id },
            select: {
                opleverModules: true,
                forms: {
                    take: 1,
                    select: {
                        formType: { select: { key: true } },
                    },
                },
            },
        });

        const modules = modulesVanWerkbon({
            opleverModules: bestaande?.opleverModules,
            formKey: bestaande?.forms[0]?.formType?.key ?? null,
        });

        const veldenFout =
            [
                ontbrekendeMateriaalSerienummers(formData),
                heeftGroep(modules, "schermen")
                    ? ontbrekendeSchermKenmerken(formData.installatie.ruimtes)
                    : null,
                heeftGroep(modules, "videowall")
                    ? ontbrekendeVideowallPanelen(
                          formData.installatie.videowallPerType,
                          formData.installatie.videowallVelden,
                          formData.installatie.videowallItemsPerType
                      )
                    : null,
                heeftGroep(modules, "kiosk")
                    ? ontbrekendeKioskKenmerken(
                          formData.installatie.kioskBlokken
                      )
                    : null,
                heeftGroep(modules, "mediaplayers")
                    ? ontbrekendeMediaplayerKenmerken(
                          formData.installatie.mediaplayersItemsPerType,
                          formData.installatie.mediaplayersPerType,
                          formData.installatie.aantalMediaplayers
                      )
                    : null,
            ]
            .filter(Boolean)
            .join(" ");

        if(veldenFout){
            return NextResponse.json(
                { error: veldenFout },
                { status: 400 }
            );
        }




        const workorder =
            await prisma.workorder.update({

                where:{
                    id
                },

                data:{
                    formData:
                        formData as object
                }

            });




        return NextResponse.json({

            success:true,

            formData:
                workorder.formData

        });


    } catch(error){


        console.error(
            "WORKORDER FORM ERROR",
            error
        );


        return NextResponse.json(

            {
                error:"Opleverformulier opslaan mislukt"
            },

            {
                status:500
            }

        );


    }


}
