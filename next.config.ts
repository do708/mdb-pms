import type { NextConfig } from "next";

const tesseractRuntimeFiles = [
    "./node_modules/tesseract.js/**/*",
    "./node_modules/tesseract.js-core/**/*",
    "./node_modules/bmp-js/**/*",
    "./node_modules/idb-keyval/**/*",
    "./node_modules/is-url/**/*",
    "./node_modules/node-fetch/**/*",
    "./node_modules/regenerator-runtime/**/*",
    "./node_modules/wasm-feature-detect/**/*",
    "./node_modules/zlibjs/**/*",
    "./node_modules/whatwg-url/**/*",
    "./node_modules/tr46/**/*",
    "./node_modules/webidl-conversions/**/*",
    "./node_modules/@napi-rs/canvas/**/*",
    "./node_modules/@napi-rs/canvas-*/**/*",
];

const nextConfig: NextConfig = {
    serverExternalPackages: [
        "@sparticuz/chromium",
        "puppeteer-core",
        "puppeteer",
        "sharp",
        "unpdf",
        "tesseract.js",
        "tesseract.js-core",
        "bmp-js",
        "idb-keyval",
        "is-url",
        "node-fetch",
        "regenerator-runtime",
        "wasm-feature-detect",
        "zlibjs",
        "whatwg-url",
        "@napi-rs/canvas",
    ],
    outputFileTracingIncludes: {
        "/api/pakbonnen": tesseractRuntimeFiles,
        "/api/pakbonnen/[id]": tesseractRuntimeFiles,
    },
    experimental: {
        proxyClientMaxBodySize: "25mb",
    },
};

export default nextConfig;
