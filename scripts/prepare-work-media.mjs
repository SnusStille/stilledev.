// The Work carousel uses an offline media mirror. Keep its CMS snapshot intact
// in source control, but only offer playable films in the built scene.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../dist/", import.meta.url);
const file = new URL("cdn/storage.googleapis.com/activetheory-v6.appspot.com/cms/projects-dev.json", root);
const projects = JSON.parse(readFileSync(file, "utf8"));
const available = path => Boolean(path) &&
    (!path.startsWith("/cdn/") || existsSync(new URL(path.slice(1), root)));
let stills = 0;
const cards = projects.filter((project, index) => {
    // Preserve numeric deep links when an earlier record lacks its poster.
    project.studioIndex = index;
    if (!available(project.video?.thumbnail)) return false;
    if (!available(project.video.url)) {
        project.video.url = "";
        stills++;
    }
    return true;
});
if (!cards.length) throw new Error("Missing Work media mirror");
writeFileSync(file, JSON.stringify(cards));
console.log(`Work media · ${cards.length} cards including ${stills} stills, ${projects.length - cards.length} missing posters skipped.`);
