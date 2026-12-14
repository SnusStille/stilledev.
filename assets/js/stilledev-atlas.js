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
    let yaw = 2, pitch = 40, toYaw = yaw, toPitch = pitch, drawnTurn = yaw;
    let sy, cy, sx, cx, pixels = 0, pin = null, pinMode = false, dragged = false;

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
    const grid = [];
    for (let lat = -75; lat <= 75; lat += 15) grid.push(Array.from({ length: 121 }, (_, i) => unit(i * 3, lat)));
    for (let lon = 0; lon < 360; lon += 15) grid.push(Array.from({ length: 61 }, (_, i) => unit(lon, i * 3 - 90)));
    function line(path, count = path.length) {
        let start = true;
        for (let i = 0; i < count; i++) {
            const [x, y, z] = project(path[i]);
            if (z < 0 && x * x + y * y < 1) { start = true; continue; }
            if (start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            start = false;
        }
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
            ? [[0, "#eaffff"], [.22, "#8fffe1b3"], [1, "#5eead400"]]
            : [[0, "#fffcdd"], [.22, "#ffcf84b3"], [1, "#ffb06300"]];
        disk(x, y, k, gradient(x, y, k, ...stops));
        disk(x, y, k * .17, cool ? "#eafffb" : "#fffde7");
    }
    function label(text, x, y, colour) {
        if (canvas.clientWidth <= 270) return;
        const right = x < .38, end = x + (right ? .27 : -.27);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(end, y - .23); ctx.lineTo(end + (right ? .18 : -.18), y - .23); ctx.stroke();
        ctx.textAlign = right ? "left" : "right"; ctx.font = ".066px nbarchitekt, monospace";
        ctx.fillStyle = colour; ctx.shadowColor = "#000"; ctx.shadowBlur = 6;
        ctx.fillText(text, end, y - .28); ctx.shadowBlur = 0;
    }
    function draw(ms) {
        if (!pixels) return;
        const t = reduced.matches ? 0 : ms * .001;
        const delta = Math.min(64, ms - last); last = ms;
        const damping = hold || reduced.matches ? 1 : 1 - Math.exp(-delta * .009);
        yaw += (toYaw - yaw) * damping; pitch += (toPitch - pitch) * damping;
        drawnTurn = yaw + (hold || pinMode ? 0 : 4 * Math.sin(t * .21));
        sy = Math.sin(drawnTurn * rad); cy = Math.cos(drawnTurn * rad);
        sx = Math.sin(pitch * rad); cx = Math.cos(pitch * rad);
        const scale = pixels * .397;
        ctx.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2);
        ctx.clearRect(-1.3, -1.3, 2.6, 2.6);
        disk(0, 0, 1.23, gradient(0, 0, 1.23, [0, "#12253300"], [.735, "#76cded0a"], [.81, "#8af9e82b"], [1, "#76c9e400"]));
        disk(0, 0, 1, gradient(-.55, -.75, 1.85, [0, "#235760"], [.55, "#0a1c2b"], [.92, "#070b17"], [1, "#232e3e"]));
        ctx.lineWidth = .0023; ctx.strokeStyle = "#c6f4fb32"; ctx.beginPath();
        for (const path of grid) line(path);
        ctx.stroke();
        for (const v of points) {
            const d = v[2] * cy + v[0] * sy, z = d * cx + v[1] * sx;
            if (z <= 0) continue;
            const x = v[0] * cy - v[2] * sy, y = d * sx - v[1] * cx;
            const light = .56 - .46 * y - .33 * x + .12 * Math.sin(x * 6 + t);
            ctx.fillStyle = light > .85 ? "#d0fff2" : light > .53 ? "#8bccce" : light > .21 ? "#598fa3" : "#33516d";
            const size = .006 + .008 * z;
            ctx.fillRect(x - size * .5, y - size * .5, size, size);
        }
        disk(0, 0, 1, gradient(0, 0, 1, [0, "#040e1900"], [.80, "#050d1925"], [.97, "#65cce616"], [1, "#b7fff8a8"]));
        const arc = ctx.createLinearGradient(-1, -1, .86, .92);
        arc.addColorStop(0, "#eafff8"); arc.addColorStop(.4, "#98e6ef33"); arc.addColorStop(1, "#abbadd92");
        ctx.strokeStyle = arc; ctx.lineWidth = .004; ctx.beginPath(); ctx.arc(0, 0, 1, 0, tau); ctx.stroke();
        ctx.beginPath(); ctx.lineWidth = .0026;
        for (let i = 0; i < 180; i++) {
            const a = i * tau / 180, r = i % 15 === 0 ? 1.13 : i % 5 === 0 ? 1.095 : 1.074;
            ctx.moveTo(1.055 * Math.cos(a), 1.055 * Math.sin(a)); ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
        }
        ctx.stroke();
        ctx.strokeStyle = "#ffe4b291"; ctx.lineWidth = .003;
        for (const [i, path] of routes.entries()) {
            ctx.beginPath(); line(path); ctx.stroke();
            const j = Math.floor(72 * ((t * .17 + i * .26) % 1));
            const [x, y, z] = project(path[j]);
            if (z > 0 || x * x + y * y > 1) beacon(x, y, .035);
        }
        if (pin) {
            const progress = reduced.matches ? 1 : Math.min(1, (ms - pin.at) / 1100);
            const eased = 1 - Math.pow(1 - progress, 3);
            ctx.save(); ctx.strokeStyle = "#a8ffea"; ctx.lineWidth = .007;
            ctx.setLineDash([.022, .013]); ctx.beginPath(); line(pin.path, Math.max(2, Math.ceil(eased * 73))); ctx.stroke(); ctx.restore();
            const spark = project(pin.path[Math.min(72, Math.floor(eased * 72))]);
            if (spark[2] > 0) beacon(spark[0], spark[1], .055, true);
            const [x, y, z] = project(pin.point);
            if (z > -.02) {
                beacon(x, y, .13, true);
                ctx.beginPath(); ctx.arc(x, y, .042, 0, tau); ctx.strokeStyle = "#b5ffeb"; ctx.lineWidth = .005; ctx.stroke();
                label(pin.shortName.toUpperCase(), x, y, "#d9fff4");
            }
        }
        const [x, y, z] = project(base);
        if (z > .01) {
            beacon(x, y, .115);
            ctx.beginPath(); ctx.arc(x, y, .049 + .011 * Math.sin(t * 2.7), 0, tau);
            ctx.strokeStyle = "#ffe6aa"; ctx.lineWidth = .005; ctx.stroke();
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
                for (let i = 0; i < data.length; i += 2) points.push(unit(data[i] / 100, data[i + 1] / 100));
                refresh();
            }).catch(() => { started = false; });
        }
        resize(); refresh();
    }
    function setPinMode(active) {
        pinMode = active; canvas.classList.toggle("is-pinning", active);
        pinButton.setAttribute("aria-pressed", String(active));
        pinButton.textContent = active ? "Tap a point on the globe…" : "Drop a pin on the globe";
        if (active) { planner.open = false; summary.textContent = "Tap the globe to place your pin"; }
        else if (!pin) summary.innerHTML = "Remote project <span aria-hidden=\"true\">↗</span>";
        refresh();
    }
    function selectPin({ lon, lat, name, shortName, zone = null, id = "" }) {
        const km = Math.round(distanceKm(lon, lat)), hours = timeDifference(zone);
        pin = { point: unit(lon, lat), path: routeTo([lon, lat]), at: performance.now(), shortName, km };
        toYaw = lon; toPitch = Math.max(-74, Math.min(74, lat));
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
        canvas.setAttribute("aria-label", "Rotating globe centred on Gothenburg, Sweden. Use Remote project to add your city or drop a pin.");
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
    pinButton.addEventListener("click", () => setPinMode(!pinMode));
    clearButton.addEventListener("click", clearPin);
    planner.addEventListener("toggle", () => { if (pinMode && planner.open) setPinMode(false); });

    const watcher = new MutationObserver(sync);
    watcher.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-prelaunch-veil"] });
    new ResizeObserver(() => { sync(); if (running) resize(); }).observe(canvas);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", refresh);
    canvas.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0) return;
        canvas.setPointerCapture(event.pointerId);
        hold = [event.clientX, event.clientY, yaw, pitch]; dragged = false;
    });
    canvas.addEventListener("pointermove", event => {
        if (!hold || !canvas.hasPointerCapture(event.pointerId)) return;
        const dx = event.clientX - hold[0], dy = event.clientY - hold[1];
        if (dx * dx + dy * dy > 30) dragged = true;
        toYaw = hold[2] - dx * 180 / canvas.clientWidth;
        toPitch = Math.max(-74, Math.min(74, hold[3] + dy * 130 / canvas.clientHeight));
        if (reduced.matches) refresh();
    });
    canvas.addEventListener("pointerup", event => {
        if (!hold) return;
        if (pinMode && !dragged) {
            const box = canvas.getBoundingClientRect();
            const x = ((event.clientX - box.left) / box.width - .5) / .397;
            const y = ((event.clientY - box.top) / box.height - .5) / .397;
            const coordinate = unproject(x, y);
            if (!coordinate) {
                planner.open = true;
                result.textContent = "Choose a point inside the globe, then try Drop a pin again.";
                setPinMode(false);
            } else {
                const [lon, lat] = coordinate;
                const nearest = cities.reduce((best, city) => distanceKm(lon, lat, city.lon, city.lat) < distanceKm(lon, lat, best.lon, best.lat) ? city : best, cities[0]);
                const nearby = distanceKm(lon, lat, nearest.lon, nearest.lat) <= 250;
                const ns = `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? "N" : "S"}`;
                const ew = `${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? "E" : "W"}`;
                const name = nearby ? `Near ${nearest.name}, ${nearest.country}` : `Custom pin · ${ns}, ${ew}`;
                selectPin({ lon, lat, name, shortName: nearby ? `Near ${nearest.name}` : `${ns}, ${ew}`, zone: nearby ? nearest.zone : null });
                input.value = "";
            }
        }
        hold = null;
    });
    canvas.addEventListener("pointercancel", () => { hold = null; });
    canvas.addEventListener("lostpointercapture", () => { hold = null; });
    shell.querySelectorAll("button[data-turn]").forEach(button => button.addEventListener("click", () => {
        const turn = Number(button.dataset.turn);
        if (turn) toYaw += turn * 28;
        else { toYaw = 2 + 360 * Math.round((yaw - 2) / 360); toPitch = 40; }
        if (reduced.matches) refresh();
    }));
    sync();
})();
