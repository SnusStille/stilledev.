import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const template = readFileSync(new URL("templates/conversation.html", root), "utf8").trimEnd();
const marker = "    <!-- stilledev-conversation-dialog -->";

for (const name of ["index.html", "contact-info.html"]) {
    const file = new URL("dist/" + name, root);
    const page = readFileSync(file, "utf8");
    if (!page.includes(marker)) throw new Error("Missing conversation mount in " + name);
    writeFileSync(file, page.replace(marker, () => template));
}
