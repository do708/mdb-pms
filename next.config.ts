import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    serverExternalPackages: [
        "@sparticuz/chromium",
        "puppeteer-core",
        "puppeteer",
        "sharp",
        "unpdf",
        "tesseract.js",
        "@napi-rs/canvas",
    ],
    experimental: {
        proxyClientMaxBodySize: "25mb",
    },
};

export default nextConfig;