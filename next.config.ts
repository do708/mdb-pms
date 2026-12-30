import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    serverExternalPackages: [
        "@sparticuz/chromium",
        "puppeteer-core",
        "puppeteer",
        "sharp",
        "unpdf",
        "tesseract.js",
        "tesseract.js-core",
        "@napi-rs/canvas",
    ],
    outputFileTracingIncludes: {
        "/api/pakbonnen": [
            "./node_modules/tesseract.js/**/*",
            "./node_modules/tesseract.js-core/**/*",
        ],
        "/api/pakbonnen/[id]": [
            "./node_modules/tesseract.js/**/*",
            "./node_modules/tesseract.js-core/**/*",
        ],
    },
    experimental: {
        proxyClientMaxBodySize: "25mb",
    },
};

export default nextConfig;