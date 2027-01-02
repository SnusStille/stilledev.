import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Load the distributed browser module without mounting the UI.
const source = readFileSync("dist/assets/js/stilledev-card.js");
const { cardData } = await import("data:text/javascript;base64," + source.toString("base64"));
const base = "https://www.stilledev.se/";
const catalog = readFileSync("oliver-portfolio/src/content/projects/index.ts","utf8");
const ids = JSON.parse(catalog.match(/projectIds = (\[.*?\]) as const/)[1]);
const codes = new Set();

function check(data, url) {
    assert.equal(data.url, url);
    const image = readFileSync("dist" + data.image);
    assert.equal(image.toString("ascii",8,12), "WEBP");
    const qr = readFileSync("dist" + data.qr);
    assert.equal(qr.toString("ascii",1,4), "PNG");
    assert.equal(qr.readUInt32BE(16), qr.readUInt32BE(20));
    assert(qr.readUInt32BE(16) * .6 <= 256, "The QR code must fit inside the white panel");
    codes.add(qr.toString("base64"));
}
for (const name of ["fjord","eclipse","glacier"]) {
    check(cardData({dataset:{}}, name), base + "?sky=" + name);
}
for (const [i, id] of ids.entries()) {
    const dataset = {projectCard:id, cardTitle:id, cardNumber:String(i+1).padStart(2,"0")};
    const data = cardData({dataset}, "glacier");
    assert(data.qr.startsWith("/oliver-profile/studio/cards/"));
    check(data, base + "oliver-stille/project/" + id);
}
assert.equal(codes.size, 3+ids.length);
for (const name of ["","unknown","fjord&tracking=private","glacier#hidden"]) {
    assert.equal(cardData({dataset:{}},name).url, base+"?sky=fjord");
}
console.log("Studio cards passed · local artwork, distinct QR codes, canonical sky and project links.");
