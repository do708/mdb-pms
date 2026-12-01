"use client";

import { useEffect, useState } from "react";

import {
    assetStatusUrl,
    downloadMdbQrSticker,
    renderMdbQrStickerBlob,
} from "@/lib/gereedschap/qrStickerClient";

export default function GereedschapQrPreview({
    code,
    qrPath,
}: {
    code: string;
    qrPath: string;
}) {
    const [src, setSrc] = useState<string | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let objectUrl: string | null = null;
        let cancelled = false;
        setSrc(null);
        setError("");
        renderMdbQrStickerBlob(assetStatusUrl(code), code)
            .then((blob) => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(blob);
                setSrc(objectUrl);
            })
            .catch(() => {
                if (!cancelled) setError("QR-afbeelding maken mislukt");
            });
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [code]);

    return (
        <div className="mt-3 flex flex-wrap gap-4 items-start">
            {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={src}
                    alt={`QR ${code}`}
                    width={200}
                    className="rounded-lg border border-slate-200 bg-white"
                />
            ) : error ? (
                <p className="text-sm text-red-600">{error}</p>
            ) : (
                <p className="text-sm text-slate-500">QR laden…</p>
            )}
            <div className="flex flex-col gap-2 text-sm">
                <a
                    href={qrPath}
                    className="text-[#0066FF] underline"
                    target="_blank"
                    rel="noreferrer"
                >
                    Open statuspagina ({qrPath})
                </a>
                <button
                    type="button"
                    className="rounded-xl bg-[#0066FF] px-4 py-2 text-white font-semibold"
                    onClick={() =>
                        downloadMdbQrSticker(assetStatusUrl(code), code)
                    }
                >
                    QR als PNG downloaden
                </button>
            </div>
        </div>
    );
}
