import { NextResponse } from "next/server";

import { auth } from "@/auth";

import { prisma } from "@/lib/prisma";
import { assignedToEngineer } from "@/lib/archive";
import { ENGINEER_OPDRACHT_STATUS_KEYS } from "@/constants/workorderStatus";
import { loadForgottenProjectHours } from "@/lib/projects/forgottenHours";
import { teLaatInvullenWhere } from "@/lib/workorders/teLaatFilter";



export async function GET(){


    try {


        const session =
            await auth();




        if(!session?.user?.id){


            return NextResponse.json(

                {
                    error:"Niet ingelogd"
                },

                {
                    status:401
                }

            );

        }





        const tomorrow = new Date();
        tomorrow.setHours(0, 0, 0, 0);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const workorders = await prisma.workorder.findMany({
                where: {
                    AND: [
                        assignedToEngineer(session.user.id),
                        {
                            OR: [
                                {
                                    plannedDate: { lt: tomorrow },
                                    status: {
                                        in: [...ENGINEER_OPDRACHT_STATUS_KEYS],
                                    },
                                },
                                teLaatInvullenWhere(),
                            ],
                        },
                    ],
                },

                omit: {
                    formData: true,
                    aanvraagSpecificaties: true,
                    pdfData: true,
                },

                include:{


                    customer:true,


                    project:{

                        include:{

                            customer:true

                        }

                    },


                    assignedUser:true

                },


                orderBy:{

                    plannedDate:"asc"

                }

            });







        const vergetenProjectUren = await loadForgottenProjectHours({
            userId: session.user.id,
        });

        return NextResponse.json(
            {
                workorders,
                vergetenProjectUren,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            }
        );




    } catch(error){


        console.error(

            "ENGINEER API ERROR",

            error

        );



        return NextResponse.json(

            {

                error:
                "Engineer opdrachten ophalen mislukt"

            },

            {

                status:500

            }

        );


    }


}