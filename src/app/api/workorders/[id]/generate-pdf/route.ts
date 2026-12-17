import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

import { customerName } from "@/lib/workorderCustomer";

import { generateWorkorderHtmlPdf } from "@/lib/pdf/workorderHtmlPdf";
import { mapWorkorderToHtmlPdfInput } from "@/lib/pdf/mapWorkorderToHtmlPdfInput";
import { werkbonPdfBestandsnaam } from "@/lib/pdf/workorderPdfFilename";

import { requireWorkorderAccess } from "@/lib/auth/guard";
import { supabase } from "@/lib/supabase/admin";

export const maxDuration = 60;




export async function POST(
    request:NextRequest,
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




        const workorder =
            await prisma.workorder.findUnique({

                where:{
                    id
                },

                include:{

customer:true,

                    project:{

                        include:{
                            customer:true
                        }

                    },

                    assignedUser:true,

                    extraEngineers:{
                        include:{
                            user:{
                                select:{
                                    name:true
                                }
                            }
                        }
                    },

                    hours:true,

                    hardware:true,


                    photos:true,

                    signature:true

                }

            });


        if(!workorder){

            return NextResponse.json(

                {
                    error:"Opdracht niet gevonden"
                },

                {
                    status:404
                }

            );

        }




        const appUrl =
            process.env.NEXT_PUBLIC_APP_URL
            ?? "http://localhost:3000";


        const pdf =
            await generateWorkorderHtmlPdf(
                mapWorkorderToHtmlPdfInput(workorder),
                appUrl
            );




        const displayName = werkbonPdfBestandsnaam({
            number: workorder.number,
            customerName: customerName(workorder),
            locationTitle: workorder.title,
            date: workorder.workDate ?? workorder.plannedDate ?? workorder.createdAt,
        });
        const stamp = new Date()
            .toISOString()
            .slice(0, 19)
            .replace(/[:T]/g, "-");
        const filename = `workorders/${workorder.number}-${stamp}.pdf`;


        const upload =
            await supabase.storage
            .from("workorder-files")
            .upload(
                filename,
                pdf,
                {
                    contentType:
                    "application/pdf",
                    upsert:true
                }
            );


        if(upload.error){

            throw upload.error;

        }


        const url =
            supabase.storage
            .from("workorder-files")
            .getPublicUrl(
                filename
            )
            .data
            .publicUrl;




        const document =
            await prisma.document.create({

                data:{

                    name:
                        displayName,

                    type:
                        "pdf",

                    url,

                    workorderId:id

                }

            });




        return NextResponse.json({

            success:true,

            document

        });


    } catch(error){


        console.error(
            "GENERATE PDF ERROR",
            error
        );


        return NextResponse.json(

            {
                error:"PDF genereren mislukt"
            },

            {
                status:500
            }

        );


    }


}
