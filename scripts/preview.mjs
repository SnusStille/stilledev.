#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Local preview server that mirrors the Vercel rewrites in vercel.json.
//
// The site in production is served by Vercel, which resolves /legal/... to the
// generated files under dist/_legal/... and falls back to index.html for the
// scene routes. A plain static file server cannot do that, so this script
// implements the same routing for local review and for the automated checks.
//
// Usage: node scripts/preview.mjs [port] [--review]   (default 8080)
// --review provides a local, read-only simulation of both launches. Open
// /?edition=release for the released layout. No sessions or messages are created.

import { effectiveRelease } from "../lib/release.mjs";
import { createServer } from "node:http";
import { readFileSync, createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
const port = Number(process.argv[2] ?? process.env.PORT ?? 8080);

const review = process.argv.includes("--review");
const labMode = review && process.argv.includes("--ecosystem");
if (labMode && existsSync(new URL("../ecosystem/.data/preview.env",import.meta.url))) {
    process.loadEnvFile(new URL("../ecosystem/.data/preview.env",import.meta.url));
}
const ecosystem = labMode ? await (await import("../ecosystem/server/app.mjs")).createApp() : null;

function reviewAPI(path, request, response) {
    response.setHeader("Content-Type", "application/json");
    response.setHeader("Cache-Control", "no-store");
    if (request.method === "GET" && ["/api/config", "/api/release"].includes(path)) {
        const page = URL.canParse(request.headers.referer) ? new URL(request.headers.referer) : null;
        const live = labMode || page?.searchParams.get("edition") === "release";
        return response.end(JSON.stringify(effectiveRelease(live ? { mode: "live" } : null)));
    }
    if (request.method === "GET" && path === "/api/auth/session") {
        return response.end(JSON.stringify({ authenticated: false, preview: false, role: null }));
    }
    if (path === "/api/visit") return response.writeHead(204).end();
    response.writeHead(503).end(JSON.stringify({ error: "Offline in local preview." }));
}

const TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".wasm": "application/wasm",
    ".mp4": "video/mp4",
    ".mp3": "audio/mpeg",
    ".glb": "model/gltf-binary",
    ".ktx2": "image/ktx2",
    ".txt": "text/plain; charset=utf-8",
    ".xml": "application/xml; charset=utf-8",
};

// Order matters: the first matching rule wins, exactly as in vercel.json.
const RULES = [
    [/^\/legal\/read\/sv\/?$/, () => "/_legal/read/sv/overview.html"],
    [/^\/legal\/read\/sv\/([a-z][a-z0-9-]*)\/?$/, m => `/_legal/read/sv/${m[1]}.html`],
    [/^\/legal\/read\/?$/, () => "/_legal/read/en/overview.html"],
    [/^\/legal\/read\/([a-z][a-z0-9-]*)\/?$/, m => `/_legal/read/en/${m[1]}.html`],
    [/^\/legal\/sv\/?$/, () => "/_legal/scene/sv/overview.html"],
    [/^\/legal\/sv\/([a-z][a-z0-9-]*)\/?$/, m => `/_legal/scene/sv/${m[1]}.html`],
    [/^\/legal\/?$/, () => "/_legal/scene/en/overview.html"],
    [/^\/legal\/([a-z][a-z0-9-]*)\/?$/, m => `/_legal/scene/en/${m[1]}.html`],
    [/^\/privacy\/?$/, () => "/_legal/scene/en/privacy.html"],
    // contact-info.html was retired: the scene at / has the contact view.
    [/^\/(?:contact-info\/?|unsupported\.html)$/, () => "/index.html"],
    [/^\/oliver-stille\/basic\/?$/, () => "/oliver-stille.html"],
    [/^\/oliver-stille(?:\/project\/(?:custom-websites|quick-fixes|automate|scan|stilledev|budai|stillemaklarna))?\/?$/, () => "/oliver-profile/index.html"],
];

function lookup(pathname) {
    for (const [pattern, to] of RULES) {
        const match = pattern.exec(pathname);
        if (match) return to(match);
    }
    return null;
}

const RETIRED = new Set([
    "/oliver-stille/about", "/oliver-stille-about.html",
    "/create-website", "/create-website.html",
    "/skapa-hemsida", "/skapa-hemsida.html",
]);

const server = createServer((request, response) => {
    // The scene also requests local media as //cdn/… . Keep that first
    // directory instead of treating it as the host of a protocol-relative URL.
    const url = new URL(request.url.replace(/^\/+/, "/"), `http://${request.headers.host ?? "localhost"}`);
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); }
    catch { return response.writeHead(400).end(); }
    if (ecosystem && pathname === "/ecosystem") return response.writeHead(308,{Location:"/ecosystem/"}).end();
    if (ecosystem && pathname.startsWith("/ecosystem/")) return ecosystem(request,response,url);
    if (review && pathname.startsWith("/api/")) return reviewAPI(pathname, request, response);
    if (review && pathname === "/review-fixes.js") {
        response.writeHead(200, { "Content-Type": TYPES[".js"], "Cache-Control":"no-store" });
        return createReadStream(new URL("./review-fixes.js", import.meta.url)).pipe(response);
    }
    const canonical = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
    if (RETIRED.has(canonical)) {
        response.writeHead(308, { Location: "/", "Cache-Control": "public, max-age=3600" }).end();
        return;
    }

    if (ecosystem && /^\/work\/(budai|automate|scan|quick-fixes|custom-websites)$/.test(pathname)) {
      return response.writeHead(302,{Location:"/oliver-stille/project/"+pathname.slice(6)}).end();
    }
    const rewritten = lookup(pathname);
    if (rewritten) pathname = rewritten;

    let file = join(root, normalize(pathname));
    if (!file.startsWith(root)) {
        response.writeHead(403).end("Forbidden");
        return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) {
        // Single-page fallback, as configured in vercel.json.
        const fallback = join(root, "index.html");
        if (existsSync(fallback) && extname(pathname) === "") {
            response.writeHead(200, { "Content-Type": TYPES[".html"], "Cache-Control": "no-store" });
            createReadStream(fallback).pipe(response);
            return;
        }
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
        return;
    }
    const type = TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    if (request.method === "HEAD") return response.end();
    if (ecosystem && pathname === "/admin/index.html") {
        return response.end(readFileSync(file,"utf8").replace('<nav class="admin-head-nav"', '<a class="admin-quiet-link" href="/ecosystem/?console=1">BudAI / Studio</a><nav class="admin-head-nav"'));
    }
    if (ecosystem && pathname === "/oliver-profile/studio/entry.js") {
        const products = [
          ["scan","Scan","04  /  Every website has potential. Discover yours."],
          ["automate","Automate","03  /  Less repetition. More possibilities."],
          ["budai","BudAI","01  /  Imagine it. Build it. With BudAI."]
        ].map(([slug,name,description])=>({name,slug,description,mode:slug==="budai"?"chat":slug,clientName:"Stilledev",completionDate:"2027-01-01",tags:"AI, Development",uiColor:"9ce7da",video:{url:"/oliver-profile/studio/"+slug+".mp4",thumbnail:"/oliver-profile/studio/"+slug+".jpg"}}));
        return response.end("window.ecosystemProjects="+JSON.stringify(products)+";\n"+readFileSync(file,"utf8"));
    }
    if (review && pathname === "/oliver-profile/studio/quick-fixes.html") {
        const html=readFileSync(file,"utf8");
        return response.end(html.replace('<script src="brief.js', '<script src="/review-fixes.js" defer></script>\n<script src="brief.js'));
    }
    createReadStream(file).pipe(response);
});

server.listen(port, "0.0.0.0", () => {
    console.log(`Preview on http://localhost:${port}  (root ${root})`);
});
