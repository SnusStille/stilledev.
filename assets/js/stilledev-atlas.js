// Orthographic projection and a local-only remote-project planner. The land
// points are sampled from Natural Earth public-domain 1:110m data. Choosing a
// city or dropping a pin never calls geolocation, a map API or analytics.
(() => {
    const canvas = document.querySelector("#studio-earth");
    const shell = canvas?.parentElement;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!ctx || !shell) return;

    const planner = shell.querySelector("#atlas-planner");
    const summary = shell.querySelector("[data-atlas-summary]");
    const input = shell.querySelector("#atlas-city");
    const result = shell.querySelector("[data-atlas-result]");
    const brief = shell.querySelector("[data-atlas-brief]");
    const clearButton = shell.querySelector("[data-atlas-clear]");
    const pinButton = shell.querySelector("[data-pin-mode]");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const rad = Math.PI / 180, tau = Math.PI * 2;
    const home = [11.97, 57.7];

    // A compact offline gazetteer. Coordinates and IANA zones are enough to
    // answer the two questions a remote client actually has: how far away is
    // the studio, and what does the clock difference look like today (DST included).
    const cities = [
        ["gothenburg", "Gothenburg", "Sweden", 11.97, 57.7, "Europe/Stockholm", ["göteborg", "goteborg"]],
        ["stockholm", "Stockholm", "Sweden", 18.07, 59.33, "Europe/Stockholm"],
        ["malmo", "Malmö", "Sweden", 13.0, 55.6, "Europe/Stockholm", ["malmo"]],
        ["uppsala", "Uppsala", "Sweden", 17.64, 59.86, "Europe/Stockholm"],
        ["vasteras", "Västerås", "Sweden", 16.55, 59.61, "Europe/Stockholm", ["vasteras"]],
        ["umea", "Umeå", "Sweden", 20.26, 63.83, "Europe/Stockholm", ["umea"]],
        ["oslo", "Oslo", "Norway", 10.75, 59.91, "Europe/Oslo"],
        ["bergen", "Bergen", "Norway", 5.32, 60.39, "Europe/Oslo"],
        ["copenhagen", "Copenhagen", "Denmark", 12.57, 55.68, "Europe/Copenhagen", ["københavn", "kobenhavn"]],
        ["helsinki", "Helsinki", "Finland", 24.94, 60.17, "Europe/Helsinki"],
        ["reykjavik", "Reykjavík", "Iceland", -21.9, 64.14, "Atlantic/Reykjavik", ["reykjavik"]],
        ["london", "London", "United Kingdom", -0.13, 51.51, "Europe/London"],
        ["dublin", "Dublin", "Ireland", -6.26, 53.35, "Europe/Dublin"],
        ["amsterdam", "Amsterdam", "Netherlands", 4.9, 52.37, "Europe/Amsterdam"],
        ["berlin", "Berlin", "Germany", 13.4, 52.52, "Europe/Berlin"],
        ["munich", "Munich", "Germany", 11.58, 48.14, "Europe/Berlin", ["münchen", "munchen"]],
        ["paris", "Paris", "France", 2.35, 48.86, "Europe/Paris"],
        ["zurich", "Zürich", "Switzerland", 8.54, 47.38, "Europe/Zurich", ["zurich"]],
        ["vienna", "Vienna", "Austria", 16.37, 48.21, "Europe/Vienna", ["wien"]],
        ["prague", "Prague", "Czechia", 14.42, 50.08, "Europe/Prague", ["praha"]],
        ["warsaw", "Warsaw", "Poland", 21.01, 52.23, "Europe/Warsaw", ["warszawa"]],
        ["tallinn", "Tallinn", "Estonia", 24.75, 59.44, "Europe/Tallinn"],
        ["madrid", "Madrid", "Spain", -3.7, 40.42, "Europe/Madrid"],
        ["barcelona", "Barcelona", "Spain", 2.17, 41.39, "Europe/Madrid"],
        ["lisbon", "Lisbon", "Portugal", -9.14, 38.72, "Europe/Lisbon", ["lisboa"]],
        ["rome", "Rome", "Italy", 12.5, 41.9, "Europe/Rome", ["roma"]],
        ["new-york", "New York", "United States", -74.0, 40.71, "America/New_York"],
        ["boston", "Boston", "United States", -71.06, 42.36, "America/New_York"],
        ["toronto", "Toronto", "Canada", -79.38, 43.65, "America/Toronto"],
        ["vancouver", "Vancouver", "Canada", -123.12, 49.28, "America/Vancouver"],
        ["chicago", "Chicago", "United States", -87.63, 41.88, "America/Chicago"],
        ["austin", "Austin", "United States", -97.74, 30.27, "America/Chicago"],
        ["san-francisco", "San Francisco", "United States", -122.42, 37.77, "America/Los_Angeles"],
        ["los-angeles", "Los Angeles", "United States", -118.24, 34.05, "America/Los_Angeles"],
        ["sao-paulo", "São Paulo", "Brazil", -46.63, -23.55, "America/Sao_Paulo", ["sao paulo"]],
        ["buenos-aires", "Buenos Aires", "Argentina", -58.38, -34.6, "America/Argentina/Buenos_Aires"],
        ["dubai", "Dubai", "United Arab Emirates", 55.27, 25.2, "Asia/Dubai"],
        ["cape-town", "Cape Town", "South Africa", 18.42, -33.93, "Africa/Johannesburg"],
        ["singapore", "Singapore", "Singapore", 103.82, 1.35, "Asia/Singapore"],
        ["hong-kong", "Hong Kong", "China", 114.17, 22.32, "Asia/Hong_Kong"],
        ["tokyo", "Tokyo", "Japan", 139.7, 35.68, "Asia/Tokyo"],
        ["seoul", "Seoul", "South Korea", 126.98, 37.57, "Asia/Seoul"],
        ["sydney", "Sydney", "Australia", 151.21, -33.87, "Australia/Sydney"],
        ["melbourne", "Melbourne", "Australia", 144.96, -37.81, "Australia/Melbourne"],
    ].map(([id, name, country, lon, lat, zone, aliases = []]) => ({ id, name, country, lon, lat, zone, aliases }));

    const points = [], routes = [];
    let started = false, running = false, frame = 0, last = 0, hold = null;
    let yaw = 2, pitch = 40, toYaw = yaw, toPitch = pitch, drawnTurn = yaw, sway = 0;
    let sy, cy, sx, cx, pixels = 0, pin = null, pinMode = false, dragged = false;
    let solarAt = -Infinity, sun = null;
    let lightCanvas, lightContext, lightImage, lightKey = "";

    const clamp01 = value => Math.max(0, Math.min(1, value));
    const smooth = (from, to, value) => {
        const x = clamp01((value - from) / (to - from));
        return x * x * (3 - 2 * x);
    };
    const nearestTurn = lon => lon + 360 * Math.round((yaw - lon) / 360);

    function unit(lon, lat) {
        const c = Math.cos(lat * rad);
        return [c * Math.sin(lon * rad), Math.sin(lat * rad), c * Math.cos(lon * rad)];
    }
    function distanceKm(aLon, aLat, bLon = home[0], bLat = home[1]) {
        const p1 = aLat * rad, p2 = bLat * rad, dp = (bLat - aLat) * rad, dl = (bLon - aLon) * rad;
        const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
        return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
    }
    function routeTo(destination) {
        const right = unit(destination[0], destination[1]);
        const dot = Math.max(-1, Math.min(1, base[0] * right[0] + base[1] * right[1] + base[2] * right[2]));
        const omega = Math.acos(dot), sinOmega = Math.sin(omega), path = [];
        if (omega < 1e-5) return Array.from({ length: 73 }, () => [...base]);
        for (let i = 0; i <= 72; i++) {
            const t = i / 72;
            const a = sinOmega < 1e-6 ? 1 - t : Math.sin((1 - t) * omega) / sinOmega;
            const b = sinOmega < 1e-6 ? t : Math.sin(t * omega) / sinOmega;
            const scale = 1 + .17 * Math.sin(Math.PI * t);
            path.push(base.map((v, k) => (v * a + right[k] * b) * scale));
        }
        return path;
    }
    function zoneOffset(zone, date) {
        try {
            const parts = new Intl.DateTimeFormat("en-CA", {
                timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit",
                day: "2-digit", hour: "2-digit", minute: "2-digit"
            }).formatToParts(date);
            const get = type => Number(parts.find(part => part.type === type)?.value);
            return (Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) -
                Math.floor(date.getTime() / 60000) * 60000) / 3600000;
        } catch { return null; }
    }
    function timeDifference(zone) {
        if (!zone) return null;
        const now = new Date(), local = zoneOffset(zone, now), studio = zoneOffset("Europe/Stockholm", now);
        return local == null || studio == null ? null : Math.round((local - studio) * 4) / 4;
    }
    function describeDifference(hours) {
        if (hours == null) return "Select the nearest city for a time-zone estimate";
        if (hours === 0) return "Same time as Gothenburg";
        const absolute = Math.abs(hours), whole = Math.floor(absolute), minutes = Math.round((absolute - whole) * 60);
        const span = [whole ? `${whole} h` : "", minutes ? `${minutes} min` : ""].filter(Boolean).join(" ");
        return `${span} ${hours > 0 ? "ahead of" : "behind"} Gothenburg`;
    }
    function normalise(value) {
        return value.trim().toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    function findCity(value) {
        const query = normalise(value);
        return cities.find(city => [city.name, `${city.name}, ${city.country}`, ...city.aliases].some(name => normalise(name) === query));
    }
    const base = unit(...home);
    for (const city of [[-74, 40.71], [-21.9, 64.14], [55.27, 25.2], [139.7, 35.6], [-46.6, -23.55]]) routes.push(routeTo(city));

    function project([x, y, z]) {
        const d = z * cy + x * sy;
        return [x * cy - z * sy, d * sx - y * cx, d * cx + y * sx];
    }
    function unproject(x, y) {
        if (x * x + y * y > 1) return null;
        const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
        const turn = drawnTurn * rad, c = Math.cos(turn), s = Math.sin(turn);
        const d = y * sx + z * cx;
        const worldY = z * sx - y * cx;
        const worldX = x * c + d * s;
        const worldZ = d * c - x * s;
        return [Math.atan2(worldX, worldZ) / rad, Math.asin(Math.max(-1, Math.min(1, worldY))) / rad];
    }
    const cityNodes = cities.map(city => ({ city, point: unit(city.lon, city.lat), sun: 0 }));
    const grid = [];
    for (let lat = -75; lat <= 75; lat += 15) grid.push(Array.from({ length: 121 }, (_, i) => unit(i * 3, lat)));
    for (let lon = 0; lon < 360; lon += 15) grid.push(Array.from({ length: 61 }, (_, i) => unit(lon, i * 3 - 90)));

    // Deterministic instrumentation: no downloaded textures and no Math.random
    // changes between frames. Everything lives in the canvas' own square.
    let seed = 0x5711e;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const starBuckets = [
        { colour: "#d8e9ff45", points: [] }, { colour: "#d8e9ff91", points: [] },
        { colour: "#b9f7ef78", points: [] }, { colour: "#ffe4b887", points: [] }
    ];
    for (let i = 0; i < 105; i++) {
        const x = (random() - .5) * 2.48, y = (random() - .5) * 2.48;
        const size = i % 17 === 0 ? .007 : .0025 + random() * .0035;
        random(); // Keep the field's original deterministic spacing.
        const bucket = i % 9 === 0 ? 3 : i % 4 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
        starBuckets[bucket].points.push([x, y, size]);
    }
    const orbit = Array.from({ length: 241 }, (_, i) => {
        const a = i / 240 * tau, x = 1.16 * Math.cos(a), y = .46 * Math.sin(a);
        const tilt = -.31, c = Math.cos(tilt), s = Math.sin(tilt);
        return [x * c - y * s, x * s + y * c, .92 * Math.sin(a), a];
    });
    const ticks = Array.from({ length: 180 }, (_, i) => {
        const a = i * tau / 180, r = i % 15 === 0 ? 1.13 : i % 5 === 0 ? 1.095 : 1.074;
        return [1.055 * Math.cos(a), 1.055 * Math.sin(a), r * Math.cos(a), r * Math.sin(a)];
    });

    function solarPosition(date) {
        // NOAA's compact fractional-year approximation: more than sufficient
        // for a lighting terminator, including the equation of time and DST-free UTC.
        const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
        const gamma = tau / 365.2422 * (day - .5);
        const equation = 229.18 * (.000075 + .001868 * Math.cos(gamma) - .032077 * Math.sin(gamma) -
            .014615 * Math.cos(2 * gamma) - .040849 * Math.sin(2 * gamma));
        const declination = .006918 - .399912 * Math.cos(gamma) + .070257 * Math.sin(gamma) -
            .006758 * Math.cos(2 * gamma) + .000907 * Math.sin(2 * gamma) -
            .002697 * Math.cos(3 * gamma) + .00148 * Math.sin(3 * gamma);
        const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
        const lon = ((720 - minutes - equation) / 4 + 540) % 360 - 180;
        const lat = declination / rad;
        return { lon, lat, point: unit(lon, lat) };
    }
    function sunlight(point) {
        if (!sun) return 0;
        return point[0] * sun.point[0] + point[1] * sun.point[1] + point[2] * sun.point[2];
    }
    function updateSolar(ms) {
        if (sun && ms - solarAt < 60000) return;
        solarAt = ms; sun = solarPosition(new Date());
        for (const point of points) point[3] = sunlight(point);
        for (const node of cityNodes) node.sun = sunlight(node.point);
    }
    function ensurePaint() {
        if (lightCanvas) return;
        lightCanvas = document.createElement("canvas"); lightCanvas.width = lightCanvas.height = 96;
        lightContext = lightCanvas.getContext("2d");
        lightImage = lightContext.createImageData(96, 96);
    }
    function paintOcean(sunView) {
        ensurePaint();
        // The idle camera moves less than a tenth of a degree per frame. A
        // quantized view key avoids repainting an unchanged soft light field;
        // dragging still updates it immediately, at a fixed 96² cost.
        const key = `${Math.round(sunView[0] * 72)},${Math.round(sunView[1] * 72)},${Math.round(sunView[2] * 72)}`;
        if (key !== lightKey) {
            lightKey = key;
            const data = lightImage.data, n = lightCanvas.width;
            let hx = sunView[0], hy = sunView[1], hz = sunView[2] + 1;
            const hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl;
            let offset = 0;
            for (let py = 0; py < n; py++) {
                const y = (py + .5) / n * 2 - 1;
                for (let px = 0; px < n; px++, offset += 4) {
                    const x = (px + .5) / n * 2 - 1, r2 = x * x + y * y;
                    if (r2 >= 1) { data[offset + 3] = 0; continue; }
                    const z = Math.sqrt(1 - r2), ndotl = x * sunView[0] + y * sunView[1] + z * sunView[2];
                    const day = smooth(-.17, .27, ndotl), diffuse = Math.max(0, ndotl);
                    const edge = 1 - z, rim = edge * edge * edge, limb = .72 + .28 * z;
                    let s = Math.max(0, x * hx + y * hy + z * hz);
                    s *= s; s *= s; s *= s; s *= s; s *= s; // s³² without pow()
                    const specular = s * day;
                    data[offset] = Math.min(255, (3 + 7 * day + 8 * diffuse) * limb + rim * (15 + 22 * day) + 78 * specular);
                    data[offset + 1] = Math.min(255, (8 + 24 * day + 27 * diffuse) * limb + rim * (13 + 104 * day) + 142 * specular);
                    data[offset + 2] = Math.min(255, (19 + 25 * day + 25 * diffuse) * limb + rim * (36 + 92 * day) + 146 * specular);
                    data[offset + 3] = Math.round(255 * clamp01((1 - Math.sqrt(r2)) * n * 1.4));
                }
            }
            lightContext.putImageData(lightImage, 0, 0);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(lightCanvas, -1, -1, 2, 2);
    }
    function line(path, from = 0, to = path.length) {
        let start = true;
        for (let i = from; i < to; i++) {
            const [x, y, z] = project(path[i]);
            if (z < 0 && x * x + y * y < 1) { start = true; continue; }
            if (start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            start = false;
        }
    }
    function strokeOrbit(front) {
        ctx.beginPath();
        let start = true;
        for (const [x, y, z] of orbit) {
            const visible = front ? z >= 0 : z < 0 && x * x + y * y >= 1;
            if (!visible) { start = true; continue; }
            if (start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            start = false;
        }
        ctx.stroke();
    }
    function disk(x, y, r, colour) {
        ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, tau); ctx.fill();
    }
    function gradient(x, y, r, ...stops) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        for (const [at, color] of stops) g.addColorStop(at, color);
        return g;
    }
    function beacon(x, y, k, cool = false) {
        const stops = cool
            ? [[0, "#eaffff"], [.18, "#8fffe1bd"], [.48, "#5eead448"], [1, "#5eead400"]]
            : [[0, "#fffcdd"], [.18, "#ffcf84b8"], [.48, "#ffad6340"], [1, "#ffb06300"]];
        disk(x, y, k, gradient(x, y, k, ...stops));
        disk(x, y, Math.max(.005, k * .15), cool ? "#eafffb" : "#fffde7");
    }
    function label(text, x, y, colour) {
        if (canvas.clientWidth <= 270) return;
        const right = x < .38, end = x + (right ? .27 : -.27);
        ctx.save(); ctx.strokeStyle = colour; ctx.lineWidth = .0025;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(end, y - .23); ctx.lineTo(end + (right ? .18 : -.18), y - .23); ctx.stroke();
        ctx.textAlign = right ? "left" : "right"; ctx.font = ".066px nbarchitekt, monospace";
        ctx.fillStyle = colour; ctx.shadowColor = "#000"; ctx.shadowBlur = 6;
        ctx.fillText(text, end, y - .28); ctx.restore();
    }
    function draw(ms) {
        if (!pixels) return;
        const t = reduced.matches ? 0 : ms * .001;
        const delta = Math.min(64, Math.max(0, ms - last)); last = ms;
        const damping = hold || reduced.matches ? 1 : 1 - Math.exp(-delta * .009);
        yaw += (toYaw - yaw) * damping; pitch += (toPitch - pitch) * damping;
        const swayTarget = hold || pin || reduced.matches ? 0 : 5 * Math.sin(t * .21);
        sway += (swayTarget - sway) * (reduced.matches ? 1 : 1 - Math.exp(-delta * .012));
        drawnTurn = yaw + sway;
        sy = Math.sin(drawnTurn * rad); cy = Math.cos(drawnTurn * rad);
        sx = Math.sin(pitch * rad); cx = Math.cos(pitch * rad);
        updateSolar(ms);
        const sunView = project(sun.point);
        const scale = pixels * .397;
        ctx.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2);
        ctx.clearRect(-1.3, -1.3, 2.6, 2.6);

        // A restrained deep field, then the rear half of one inclined orbit.
        for (const bucket of starBuckets) {
            ctx.fillStyle = bucket.colour; ctx.beginPath();
            for (const [x, y, size] of bucket.points) ctx.rect(x - size / 2, y - size / 2, size, size);
            ctx.fill();
        }
        ctx.strokeStyle = "#9edce326"; ctx.lineWidth = .0022; strokeOrbit(false);
        disk(0, 0, 1.24, gradient(0, 0, 1.24,
            [0, "#12253300"], [.72, "#76cded08"], [.805, "#8af9e836"], [.86, "#6388d516"], [1, "#76c9e400"]));
        paintOcean(sunView);

        ctx.lineWidth = .0019; ctx.strokeStyle = "#bfe9f32b"; ctx.beginPath();
        for (const path of grid) line(path);
        ctx.stroke();
        for (const v of points) {
            const d = v[2] * cy + v[0] * sy, z = d * cx + v[1] * sx;
            if (z <= 0) continue;
            const x = v[0] * cy - v[2] * sy, y = d * sx - v[1] * cx;
            const day = smooth(-.16, .3, v[3]), directional = clamp01(.46 + v[3] * .5 - x * .1 - y * .13);
            ctx.fillStyle = day < .18 ? "#2a3c61" : day < .48 ? "#527b91" :
                directional > .72 ? "#d2fff0" : directional > .43 ? "#91ced0" : "#6396aa";
            const size = (.0055 + .0085 * z) * (day < .18 ? .86 : 1);
            ctx.fillRect(x - size * .5, y - size * .5, size, size);
        }

        // Cities wake up only on the night side. Three batched translucent
        // halos approximate a glow with three fills, not dozens of scaled sprites.
        const litCities = [];
        for (const node of cityNodes) {
            if (node.sun > .2) continue;
            const [x, y, z] = project(node.point);
            if (z <= .015) continue;
            const strength = smooth(.2, -.24, node.sun) * (.45 + .55 * z);
            litCities.push([x, y, .025 + .026 * strength, .0045 + .004 * strength]);
        }
        for (const [portion, colour] of [[1, "#ffb06010"], [.64, "#ffc4741c"], [.32, "#ffe0a34a"]]) {
            ctx.fillStyle = colour; ctx.beginPath();
            for (const [x, y, radius] of litCities) { ctx.moveTo(x + radius * portion, y); ctx.arc(x, y, radius * portion, 0, tau); }
            ctx.fill();
        }
        ctx.fillStyle = "#ffdda3d9"; ctx.beginPath();
        for (const [x, y, , core] of litCities) ctx.rect(x - core / 2, y - core / 2, core, core);
        ctx.fill();
        disk(0, 0, 1, gradient(0, 0, 1,
            [0, "#040e1900"], [.8, "#050d1918"], [.965, "#65cce612"], [1, "#b7fff86b"]));
        const arc = ctx.createLinearGradient(-sunView[0], -sunView[1], sunView[0], sunView[1]);
        arc.addColorStop(0, "#777fbf88"); arc.addColorStop(.46, "#789cab42"); arc.addColorStop(1, "#e5fff5e0");
        ctx.strokeStyle = arc; ctx.lineWidth = .0045; ctx.beginPath(); ctx.arc(0, 0, 1, 0, tau); ctx.stroke();

        ctx.strokeStyle = "#b2f5e582"; ctx.lineWidth = .0026; strokeOrbit(true);
        const satelliteIndex = Math.floor(((reduced.matches ? .14 : (t * .016 + .14) % 1)) * 240);
        const satellite = orbit[satelliteIndex], next = orbit[(satelliteIndex + 1) % 240];
        if (satellite[2] >= 0 || satellite[0] ** 2 + satellite[1] ** 2 >= 1) {
            beacon(satellite[0], satellite[1], .032, true);
            ctx.save(); ctx.translate(satellite[0], satellite[1]);
            ctx.rotate(Math.atan2(next[1] - satellite[1], next[0] - satellite[0]));
            ctx.fillStyle = "#d9fff5"; ctx.fillRect(-.018, -.003, .036, .006);
            ctx.fillStyle = "#85b9c8"; ctx.fillRect(-.005, -.008, .01, .016); ctx.restore();
        }

        ctx.strokeStyle = "#b6dce06b"; ctx.lineWidth = .0024; ctx.beginPath();
        for (const [x1, y1, x2, y2] of ticks) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
        ctx.stroke();

        // The studio's standing connections: hairline arcs with a short lit tail.
        for (const [i, path] of routes.entries()) {
            ctx.beginPath(); ctx.strokeStyle = "#f5d7a45c"; ctx.lineWidth = .0024; line(path); ctx.stroke();
            const j = Math.floor(72 * ((t * .12 + i * .23) % 1));
            ctx.beginPath(); ctx.strokeStyle = "#ffe6b3a8"; ctx.lineWidth = .0036;
            line(path, Math.max(0, j - 7), j + 1); ctx.stroke();
            const [x, y, z] = project(path[j]);
            if (z > 0 || x * x + y * y > 1) beacon(x, y, .03);
        }
        if (pin) {
            const age = Math.max(0, ms - pin.at);
            const progress = reduced.matches ? 1 : Math.min(1, age / 1100);
            const eased = 1 - Math.pow(1 - progress, 3);
            if (pin.km > 0) {
                ctx.save(); ctx.strokeStyle = "#8fffe13d"; ctx.lineWidth = .0025;
                ctx.setLineDash([.018, .014]); ctx.beginPath(); line(pin.path); ctx.stroke(); ctx.restore();
                const count = reduced.matches ? pin.path.length : Math.max(2, Math.ceil(eased * pin.path.length));
                ctx.beginPath(); ctx.strokeStyle = "#7fffd426"; ctx.lineWidth = .012; line(pin.path, 0, count); ctx.stroke();
                ctx.beginPath(); ctx.strokeStyle = "#b5ffebde"; ctx.lineWidth = .0042; line(pin.path, 0, count); ctx.stroke();
                if (!reduced.matches) {
                    const phase = progress < 1 ? eased : ((age - 1100) / 4600) % 1;
                    const spark = project(pin.path[Math.min(72, Math.floor(phase * 72))]);
                    if (spark[2] > 0) beacon(spark[0], spark[1], .052, true);
                }
            }
            const [x, y, z] = project(pin.point);
            if (z > -.02) {
                beacon(x, y, .125, true);
                ctx.beginPath(); ctx.arc(x, y, .042, 0, tau); ctx.strokeStyle = "#b5ffeb"; ctx.lineWidth = .0045; ctx.stroke();
                if (!reduced.matches && age < 1800) {
                    const wave = age / 1800;
                    ctx.globalAlpha = (1 - wave) ** 2;
                    ctx.beginPath(); ctx.arc(x, y, .045 + .13 * (1 - (1 - wave) ** 2), 0, tau);
                    ctx.strokeStyle = "#a8ffea"; ctx.lineWidth = .004; ctx.stroke(); ctx.globalAlpha = 1;
                }
                if (pin.km > 0) label(pin.shortName.toUpperCase(), x, y, "#d9fff4");
            }
        }
        const [x, y, z] = project(base);
        if (z > .01) {
            beacon(x, y, .115);
            ctx.beginPath(); ctx.arc(x, y, .049 + .011 * Math.sin(t * 2.7), 0, tau);
            ctx.strokeStyle = "#ffe6aa"; ctx.lineWidth = .0045; ctx.stroke();
            label("GOTHENBURG", x, y, "#fff6d5");
        }
        if (pinMode) {
            ctx.beginPath(); ctx.arc(0, 0, .032, 0, tau); ctx.moveTo(-.07, 0); ctx.lineTo(-.018, 0);
            ctx.moveTo(.018, 0); ctx.lineTo(.07, 0); ctx.moveTo(0, -.07); ctx.lineTo(0, -.018);
            ctx.moveTo(0, .018); ctx.lineTo(0, .07); ctx.strokeStyle = "#c8fff0cc"; ctx.lineWidth = .004; ctx.stroke();
        }
    }
    function animate(now) {
        if (!running) return;
        if (now - last >= (hold ? 16 : 42)) draw(now);
        if (!reduced.matches) frame = requestAnimationFrame(animate);
    }
    function resize() {
        const next = Math.min(1050, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
        if (next === pixels) return;
        pixels = canvas.height = canvas.width = next; refresh();
    }
    function refresh() {
        if (!running) return;
        cancelAnimationFrame(frame); draw(performance.now());
        if (!reduced.matches) frame = requestAnimationFrame(animate);
    }
    function sync() {
        const active = document.body.classList.contains("stilledev-contact-open") &&
            !document.body.classList.contains("stilledev-policy-open") &&
            !document.documentElement.hasAttribute("data-prelaunch-veil") && !document.hidden && canvas.clientWidth > 0;
        if (active === running) return;
        running = active;
        if (!active) { cancelAnimationFrame(frame); return; }
        if (!started) {
            started = true;
            fetch("/assets/data/coast.json").then(r => r.json()).then(data => {
                for (let i = 0; i < data.length; i += 2) {
                    const point = unit(data[i] / 100, data[i + 1] / 100);
                    point[3] = sunlight(point); points.push(point);
                }
                refresh();
            }).catch(() => { started = false; });
        }
        resize(); refresh();
    }
    function setPinMode(active) {
        pinMode = active; canvas.classList.toggle("is-pinning", active);
        pinButton.setAttribute("aria-pressed", String(active));
        pinButton.textContent = active ? "Tap anywhere on the globe…" : "Drop a pin on the globe";
        if (active) { planner.open = false; summary.textContent = "Tap anywhere on the globe · Esc to cancel"; }
        else if (!pin) summary.innerHTML = "Remote project <span aria-hidden=\"true\">↗</span>";
        refresh();
    }
    function selectPin({ lon, lat, name, shortName, zone = null, id = "" }) {
        const km = Math.round(distanceKm(lon, lat)), hours = timeDifference(zone);
        pin = { point: unit(lon, lat), path: routeTo([lon, lat]), at: performance.now(), shortName, km };
        toYaw = nearestTurn(lon); toPitch = Math.max(-74, Math.min(74, lat));
        setPinMode(false); planner.open = true;
        summary.textContent = `${shortName} → Gothenburg · ${km.toLocaleString("en-US")} km`;
        result.textContent = km === 0
            ? `${name} · You’re at the studio. Mon–Fri 09:00–17:00 Swedish time.`
            : `${name} · ${km.toLocaleString("en-US")} km to Gothenburg · ${describeDifference(hours)}.`;
        const params = new URLSearchParams({ from: id || "pin", place: name.slice(0, 90), km: String(km) });
        if (hours != null) params.set("hours", String(hours));
        brief.href = `/oliver-profile/studio/brief.html#${params}`;
        brief.hidden = clearButton.hidden = false;
        canvas.setAttribute("aria-label", `Route from ${name} to Gothenburg, ${km} kilometres. ${describeDifference(hours)}.`);
        refresh();
    }
    function chooseCity(city) {
        input.value = `${city.name}, ${city.country}`;
        selectPin({ ...city, shortName: city.name, name: `${city.name}, ${city.country}` });
    }
    function clearPin() {
        pin = null; input.value = ""; brief.hidden = clearButton.hidden = true;
        result.textContent = "Choose a city to see distance and time difference to Gothenburg.";
        summary.innerHTML = "Remote project <span aria-hidden=\"true\">↗</span>";
        toYaw = 2 + 360 * Math.round((yaw - 2) / 360); toPitch = 40;
        canvas.setAttribute("aria-label", "Interactive globe centred on Gothenburg, Sweden. Drag to orbit, tap the globe to drop a pin, or use Remote project to choose a city.");
        refresh(); input.focus();
    }

    const list = shell.querySelector("#atlas-cities");
    const fragment = document.createDocumentFragment();
    for (const city of cities) {
        const option = document.createElement("option");
        option.value = `${city.name}, ${city.country}`; option.label = city.country;
        fragment.append(option);
    }
    list.append(fragment);
    input.addEventListener("input", () => { const city = findCity(input.value); if (city) chooseCity(city); });
    input.addEventListener("keydown", event => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        const query = normalise(input.value);
        const city = findCity(query) || cities.find(item => normalise(item.name).startsWith(query) && query.length > 1);
        if (city) chooseCity(city);
        else result.textContent = "Choose a listed city, or drop a pin anywhere on the globe.";
    });
    pinButton.addEventListener("click", () => {
        const next = !pinMode; setPinMode(next);
        // The card closes to uncover the globe; do not leave keyboard focus in
        // the now-closed details element.
        if (next) summary.focus({ preventScroll: true });
    });
    clearButton.addEventListener("click", clearPin);
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || !pinMode) return;
        setPinMode(false); summary.focus({ preventScroll: true });
    });
    planner.addEventListener("toggle", () => { if (pinMode && planner.open) setPinMode(false); });

    const watcher = new MutationObserver(sync);
    watcher.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-prelaunch-veil"] });
    new ResizeObserver(() => { sync(); if (running) resize(); }).observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", refresh);
    function coordinateAt(clientX, clientY) {
        const box = canvas.getBoundingClientRect();
        if (!box.width || !box.height) return null;
        const x = ((clientX - box.left) / box.width - .5) / .397;
        const y = ((clientY - box.top) / box.height - .5) / .397;
        return unproject(x, y);
    }
    function placePinAt(clientX, clientY) {
        const coordinate = coordinateAt(clientX, clientY);
        if (!coordinate) {
            // The square canvas includes space around the sphere. In explicit
            // targeting mode, keep the mode armed so the next tap can succeed.
            if (pinMode) summary.textContent = "Tap inside the globe to place your pin · Esc to cancel";
            return false;
        }
        const [lon, lat] = coordinate;
        const nearest = cities.reduce((best, city) =>
            distanceKm(lon, lat, city.lon, city.lat) < distanceKm(lon, lat, best.lon, best.lat) ? city : best, cities[0]);
        const nearby = distanceKm(lon, lat, nearest.lon, nearest.lat) <= 250;
        const ns = `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? "N" : "S"}`;
        const ew = `${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? "E" : "W"}`;
        const name = nearby ? `Near ${nearest.name}, ${nearest.country}` : `Custom pin · ${ns}, ${ew}`;
        selectPin({ lon, lat, name, shortName: nearby ? `Near ${nearest.name}` : `${ns}, ${ew}`, zone: nearby ? nearest.zone : null });
        input.value = "";
        return true;
    }
    canvas.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0 || document.documentElement.hasAttribute("data-prelaunch-veil")) return;
        canvas.setPointerCapture?.(event.pointerId);
        // Take over at the exact rendered angle. Folding the idle sway into
        // yaw avoids a visual jump and keeps inverse projection tap-exact.
        yaw = toYaw = drawnTurn; toPitch = pitch; sway = 0;
        hold = { x: event.clientX, y: event.clientY, yaw, pitch, id: event.pointerId };
        dragged = false;
    });
    canvas.addEventListener("pointermove", event => {
        if (!hold || event.pointerId !== hold.id || !canvas.hasPointerCapture(event.pointerId)) return;
        const dx = event.clientX - hold.x, dy = event.clientY - hold.y;
        // Finger jitter must not turn an intended pin tap into a drag.
        if (dx * dx + dy * dy > 144) dragged = true;
        toYaw = hold.yaw - dx * 180 / canvas.clientWidth;
        toPitch = Math.max(-74, Math.min(74, hold.pitch + dy * 130 / canvas.clientHeight));
        if (reduced.matches) refresh();
    });
    canvas.addEventListener("pointerup", event => {
        if (!hold || event.pointerId !== hold.id) return;
        const wasDragged = dragged;
        // Release before selectPin(): keeping hold set forces damping to 1 and
        // used to make a pointer-placed pin snap instead of glide into view.
        hold = null; dragged = false;
        if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture?.(event.pointerId);
        if (!wasDragged) placePinAt(event.clientX, event.clientY);
    });
    canvas.addEventListener("pointercancel", () => { hold = null; dragged = false; });
    canvas.addEventListener("lostpointercapture", () => { hold = null; dragged = false; });
    shell.querySelectorAll("button[data-turn]").forEach(button => button.addEventListener("click", () => {
        const turn = Number(button.dataset.turn);
        if (turn) toYaw += turn * 28;
        else { toYaw = 2 + 360 * Math.round((yaw - 2) / 360); toPitch = 40; }
        if (reduced.matches) refresh();
    }));
    sync();
})();
