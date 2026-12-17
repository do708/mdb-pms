import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

import { customerName } from "@/lib/workorderCustomer";

import { generateWorkorderHtmlPdf } from "@/lib/pdf/workorderHtmlPdf";
import { mapWorkorderToHtmlPdfInput } from "@/lib/pdf/mapWorkorderToHtmlPdfInput";
import { werkbonPdfBestandsnaam } from "@/lib/pdf/workorderPdfFilename";
import { requireWorkorderAccess } from "@/lib/auth/guard";

export const maxDuration = 60;
export const runtime = "nodejs";

function pdfDownloadResponse(
    bytes: Buffer | Uint8Array,
    filename: string,
    inline = false
) {
    const safe = filename.toLowerCase().endsWith(".pdf")
        ? filename
        : `${filename}.pdf`;
    return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safe}"`,
            "Cache-Control": "no-store",
        },
    });
}

export async function GET(

    request: NextRequest,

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


                    hours:true,

                    hardware:true,

                    photos:true,

                    signature:true,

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


                }


            });






        if(!workorder){


            return NextResponse.json(

                {

                    error:
                    "Opdracht niet gevonden"

                },

                {

                    status:404

                }

            );


        }






        const pdf =
            await generateWorkorderHtmlPdf(
                mapWorkorderToHtmlPdfInput(workorder),
                (
                    process.env.NEXT_PUBLIC_APP_URL
                    ?? "http://localhost:3000"
                )
            );

        const bestandsnaam = werkbonPdfBestandsnaam({
            number: workorder.number,
            customerName: customerName(workorder),
            locationTitle: workorder.title,
            date: workorder.workDate ?? workorder.plannedDate ?? workorder.createdAt,
        });
        const preview = request.nextUrl.searchParams.get("preview") === "1";
        return pdfDownloadResponse(pdf, bestandsnaam, preview);







    } catch(error){


        console.error(

            "PDF GENERATE ERROR",

            error

        );



        return NextResponse.json(

            {

                error:
                "PDF maken mislukt"

            },

            {

                status:500

            }

        );


    }


}