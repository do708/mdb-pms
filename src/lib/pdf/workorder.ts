import { PDFDocument, rgb, StandardFonts } from "pdf-lib";



export async function generateWorkorderPdf(workorder:any) {


    const pdfDoc = await PDFDocument.create();



    const page = pdfDoc.addPage([595,842]);


    const font =
        await pdfDoc.embedFont(
            StandardFonts.Helvetica
        );


    const bold =
        await pdfDoc.embedFont(
            StandardFonts.HelveticaBold
        );




    let y = 800;



    function text(

        value:string,

        size = 12,

        useBold = false

    ){

        page.drawText(

            value || "",

            {

                x:50,

                y,

                size,

                font:
                    useBold
                    ? bold
                    : font,

                color:rgb(
                    0,
                    0,
                    0
                )

            }

        );


        y -= size + 10;

    }





    text(
        "MDB Networks - Opdracht",
        18,
        true
    );


    if (workorder.number) {
        text(`Opdrachtnummer: ${workorder.number}`);
    }

    if (workorder.workDate) {
        text(
            `Datum: ${new Date(workorder.workDate).toLocaleDateString("nl-NL")}`
        );
    }



    y -= 10;



    if (workorder.project?.name) {
        text("Project", 14, true);
        text(workorder.project.name);
    }

    if (workorder.project?.customer?.name) {
        text(`Opdrachtgever: ${workorder.project.customer.name}`);
    }



    y -= 10;



    if (workorder.description) {
        text("Werkzaamheden", 14, true);
        text(workorder.description);
    }



    y -= 10;



    if ((workorder.hours ?? []).length > 0) {
        text("Uren", 14, true);

        for (const hour of workorder.hours ?? []) {
            const datum = hour.date
                ? new Date(hour.date).toLocaleDateString("nl-NL")
                : "";
            const uren = hour.hours ? `${hour.hours} uur` : "";
            const regel = [datum, uren].filter(Boolean).join(" - ");
            if (regel) {
                text(regel);
            }
        }
    }



    y -= 10;



    text(
        "Hardware",
        14,
        true
    );


    for(
        const item of workorder.hardware ?? []
    ){

        text(
            `${item.name} ${item.brand ?? ""} ${item.model ?? ""}`
        );

    }





    y -= 10;



    text(
        "Foto's",
        14,
        true
    );


    text(
        `${workorder.photos?.length ?? 0} foto's toegevoegd`
    );




    y -= 10;



    text(
        "Opdrachtgever handtekening",
        14,
        true
    );


    text(
        workorder.signature
        ? "Ondertekend"
        : "Geen handtekening"
    );






    return await pdfDoc.save();


}