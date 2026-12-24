import { NextRequest, NextResponse } from "next/server";

import { requireApiUser } from "@/lib/auth/guard";
import { supabase } from "@/lib/supabase/admin";
import {
    compressPhoto,
    photoStorageName,
} from "@/lib/images/compressPhoto";








export async function POST(

    request: NextRequest

) {


    try {

        const guard =
            await requireApiUser();

        if(!guard.ok){
            return guard.response;
        }



        const formData =
            await request.formData();



        const file =
            formData.get("file") as File;



        if(!file){


            return NextResponse.json(

                {

                    success:false,

                    error:"Geen bestand ontvangen"

                },

                {

                    status:400

                }

            );


        }





        const bytes =
            await file.arrayBuffer();

        const rawBuffer =
            Buffer.from(bytes);

        const compressed = await compressPhoto(
            rawBuffer,
            file.type || "application/octet-stream",
            { maxEdgePx: 3200, jpegQuality: 92 }
        );

        const filename =
            `${Date.now()}-${photoStorageName(file.name, compressed.extension)}`;







        const { data, error } =

            await supabase.storage

                .from("workorder-files")

                .upload(

                    filename,

                    compressed.buffer,

                    {

                        contentType:
                            compressed.contentType,

                        upsert:false

                    }

                );







        if(error){


            console.error(
                error
            );


            return NextResponse.json(

                {

                    success:false,

                    error:error.message

                },

                {

                    status:500

                }

            );


        }








        const {

            data:urlData

        } = supabase.storage

            .from("workorder-files")

            .getPublicUrl(

                data.path

            );







        const publicUrl = urlData.publicUrl;
        const viewUrl = `/api/files?path=${encodeURIComponent(data.path)}`;

        return NextResponse.json({

            success:true,

            url: viewUrl,
            publicUrl,
            filename:data.path

        });







    } catch(error){



        console.error(
            "UPLOAD ERROR:",
            error
        );



        return NextResponse.json(

            {

                success:false,

                error:"Upload mislukt"

            },

            {

                status:500

            }

        );


    }


}