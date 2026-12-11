#!/usr/bin/env node
// © 2026 Stilledev. All rights reserved.
// Rendered-layout test for the Legal Center.
//
// The static checker in check-legal.mjs reads files; it cannot see what a
// browser does with them. That gap let a real bug through: the reading
// progress bar was appended to `.legal-layout`, which is a two-column grid, so
// it became the first grid item. The sidebar slid into the article's column,
// the article wrapped onto a second row with a quarter of the width, and the
// page looked like the navigation and the document had swapped places. Every
// file was correct. Only the rendered result was wrong.
//
// This script starts the preview server, drives a headless Chromium, and
// asserts the geometry that a person checking the page would look for:
//
//   * the sidebar occupies the left column and the article the right one,
//   * both start at the same y (they are on one row, not stacked),
//   * the article is the wider of the two,
//   * nothing but those two elements is a grid item in `.legal-layout`,
//   * the article's prose stays within a readable measure,
//   * on a phone the sidebar is gone and the article is full width.
//
// Chromium is not vendored: set CHROME_PATH, or have the `@sparticuz/chromium`
// and `puppeteer-core` packages installed somewhere on NODE_PATH. When neither
// is available the script reports that it was skipped and exits 0, so it never
// blocks a build on a machine that cannot run a browser. Pass --required to
// make a skip a failure, which is what CI should do.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const PORT = Number(process.env.LEGAL_TEST_PORT ?? 8099);
const BASE = `http://127.0.0.1:${PORT}`;
const required = process.argv.includes("--required");

// A browser that cannot be found or cannot start is a missing tool, not a
// defect in the pages. Report it and leave the build alone. Pass --required to
// turn that into a failure, which is what a CI runner with a browser should do.
const skip = message => {
    if (required) {
        console.log(`\u2717 rendered-layout: ${message}`);
        process.exit(1);
    }
    console.log(`\u2013 rendered-layout: skipped, ${message}`);
    process.exit(0);
};

// ---- load a browser ---------------------------------------------------------

async function loadBrowser() {
    const candidates = [
        // The installed project layout, then whatever NODE_PATH offers. No
        // hard-coded absolute paths: they work on the machine that wrote them
        // and nowhere else.
        `${ROOT}node_modules`,
        ...(process.env.NODE_PATH ?? "").split(":").filter(Boolean),
    ];
    for (const base of candidates) {
        const require = createRequire(`${base}/`);
        for (const flavour of ["puppeteer-core", "puppeteer"]) {
            let puppeteer;
            try { puppeteer = require(flavour); } catch { continue; }

            let executablePath = process.env.CHROME_PATH;
            if (!executablePath) {
                try {
                    // @sparticuz/chromium resolves its bundled binary through an
                    // async function, so this has to be awaited; treating the
                    // promise as a path made the loader give up on a browser
                    // that was actually there.
                    executablePath = await require("@sparticuz/chromium").executablePath();
                } catch { /* fall back to whatever puppeteer ships with */ }
            }
            if (executablePath && !existsSync(executablePath)) {
                // A path was given but the binary is gone. Keep looking.
                continue;
            }
            return { puppeteer, executablePath };
        }
    }
    return null;
}

const browser = await loadBrowser();
if (!browser) skip("no headless Chromium available (set CHROME_PATH or install puppeteer-core)");

// ---- start the preview server ----------------------------------------------

const server = spawn(process.execPath, ["scripts/preview.mjs", String(PORT)], {
    cwd: ROOT, stdio: "ignore", detached: false,
});
const stopServer = () => { try { server.kill("SIGTERM"); } catch { /* already gone */ } };
process.on("exit", stopServer);

async function waitForServer() {
    for (let attempt = 0; attempt < 60; attempt++) {
        try {
            const response = await fetch(`${BASE}/legal/terms`);
            if (response.ok) return;
        } catch { /* not up yet */ }
        await new Promise(resolve => setTimeout(resolve, 250));
    }
    throw new Error("preview server did not start");
}

// ---- assertions -------------------------------------------------------------

const problems = [];
const check = (condition, message) => { if (!condition) problems.push(message); };

// Launch failures mean "this machine has no usable browser", which is not a
// defect in the pages. They are reported as a skip. A page that loads but lays
// out wrongly is the failure this script exists to catch, and that cannot be
// mistaken for a launch problem.
const launch = async () => browser.puppeteer.launch({
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    executablePath: browser.executablePath,
    headless: true,
});



// Measure the page at one viewport. Returns the boxes we care about.
const measure = async (page, width) => {
    await page.setViewport({ width, height: 900 });
    await page.goto(`${BASE}/legal/terms`, { waitUntil: "networkidle0" });
    await new Promise(resolve => setTimeout(resolve, 900));
    return page.evaluate(() => {
        const box = selector => {
            const element = document.querySelector(selector);
            if (!element) return null;
            const rect = element.getBoundingClientRect();
            return {
                x: Math.round(rect.x), y: Math.round(rect.y),
                width: Math.round(rect.width), height: Math.round(rect.height),
            };
        };
        const layout = document.querySelector(".legal-layout");
        return {
            sidebar: box(".legal-sidebar"),
            article: box(".legal-article"),
            articleProse: box(".legal-section p"),
            layoutDisplay: layout ? getComputedStyle(layout).display : null,
            // Every direct child of the grid, so a stray element cannot hide.
            gridItems: layout
                ? [...layout.children].filter(child =>
                    getComputedStyle(child).display !== "none" && child !== layout).map(child => child.className)
                : [],
            mobileNavVisible: (() => {
                const nav = document.querySelector(".legal-mobile-nav");
                return nav ? getComputedStyle(nav).display !== "none" : false;
            })(),
        };
    });
};

try {
    await waitForServer();
    let instance;
    try {
        instance = await launch();
    } catch (error) {
        // Could not start the browser at all. That is the machine, not the page.
        stopServer();
        skip(`the browser would not start (${String(error.message).split("\n")[0]})`);
    }
    const page = await instance.newPage();

    // ---- desktop: two columns, one row --------------------------------------
    const desktop = await measure(page, 1440);
    const { sidebar, article } = desktop;

    check(Boolean(sidebar) && Boolean(article), "desktop: sidebar or article is missing");
    if (sidebar && article) {
        check(desktop.layoutDisplay === "grid", `desktop: .legal-layout is ${desktop.layoutDisplay}, expected grid`);
        check(sidebar.x < article.x, `desktop: sidebar starts at x=${sidebar.x}, article at x=${article.x}; the sidebar must be left of the article`);
        check(Math.abs(sidebar.y - article.y) <= 4,
            `desktop: sidebar and article do not share a row (y ${sidebar.y} vs ${article.y}) — the grid is stacking its items`);
        check(article.width > sidebar.width,
            `desktop: article is ${article.width}px wide and the sidebar ${sidebar.width}px; the article must be the wider column`);
        check(article.width >= 520,
            `desktop: the article column is only ${article.width}px wide at 1440, which means it fell out of its grid cell`);
        check(sidebar.x < 200,
            `desktop: the sidebar starts at x=${sidebar.x}; it should sit in the left column, not mid-page`);
        check(desktop.gridItems.length === 2,
            `desktop: .legal-layout has ${desktop.gridItems.length} visible grid items (${desktop.gridItems.join(", ")}); it must contain only the sidebar and the article`);
        check(!desktop.gridItems.some(name => /legal-progress/.test(name)),
            "desktop: the progress bar is a child of the page grid, which breaks the columns");
        check(!desktop.mobileNavVisible, "desktop: the mobile navigation is visible on a wide screen");
    }

    // ---- measure: prose should not run the full width -----------------------
    if (desktop.articleProse) {
        check(desktop.articleProse.width <= 760,
            `desktop: prose lines are ${desktop.articleProse.width}px wide; the measure is too long to read`);
        check(desktop.articleProse.width >= 380,
            `desktop: prose lines are only ${desktop.articleProse.width}px wide, which suggests the column collapsed`);
    }

    // ---- phone: one column --------------------------------------------------
    const phone = await measure(page, 390);
    check(Boolean(phone.article), "phone: the article is missing");
    if (phone.article) {
        check(phone.article.width >= 340,
            `phone: the article is only ${phone.article.width}px wide in a 390px viewport`);
        check(phone.article.x <= 24,
            `phone: the article starts at x=${phone.article.x}, leaving no room for the text`);
    }
    check(phone.mobileNavVisible, "phone: the collapsed navigation is not shown, so there is no way to change document");
    if (phone.sidebar) {
        check(phone.sidebar.width === 0 || phone.sidebar.x > 400,
            "phone: the desktop sidebar is still laid out at 390px; it should be hidden");
    }

    // ---- reading page: same columns, page scroll ----------------------------
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${BASE}/legal/read/terms`, { waitUntil: "networkidle0" });
    await new Promise(resolve => setTimeout(resolve, 700));
    const reading = await page.evaluate(() => {
        const box = selector => {
            const element = document.querySelector(selector);
            if (!element) return null;
            const rect = element.getBoundingClientRect();
            return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width) };
        };
        const layout = document.querySelector(".legal-layout");
        return {
            sidebar: box(".legal-sidebar"),
            article: box(".legal-article"),
            gridItems: layout ? [...layout.children]
                .filter(child => getComputedStyle(child).display !== "none")
                .map(child => child.className) : [],
        };
    });
    if (reading.sidebar && reading.article) {
        check(reading.sidebar.x < reading.article.x,
            "reading page: the sidebar is not left of the article");
        check(Math.abs(reading.sidebar.y - reading.article.y) <= 4,
            "reading page: the sidebar and article are not on the same row");
        check(reading.gridItems.length === 2,
            `reading page: .legal-layout has ${reading.gridItems.length} grid items (${reading.gridItems.join(", ")})`);
    }

    await instance.close();
} catch (error) {
    problems.push(`rendered-layout: ${error.message}`);
} finally {
    stopServer();
}

if (problems.length) {
    console.log(`\n${problems.length} layout problem(s):\n`);
    for (const problem of problems) console.log(`  \u2717 ${problem}`);
    process.exit(1);
}
console.log("\u2713 rendered layout: two columns on desktop, one on a phone");
