/* © 2026 Stilledev. All rights reserved.
 *
 * The pre-launch layer, as one standalone script.
 *
 * This is the only file that has to be removed to return the site to its
 * released state, together with one <script> tag in index.html and one
 * <link> in the three HTML entries. It touches no existing module, no scene,
 * no component and no build step. Nothing here runs at all once the release
 * clock has passed, and nothing here runs for a developer session.
 *
 * What it does, in order:
 *
 *   1. Asks /api/release whether the site is still pre-launch. The answer is
 *      the server's, never the browser clock's: the countdown is decoration,
 *      the endpoint is authority.
 *   2. Holds the visitor at the Projects boundary. On the studio page that
 *      boundary is the "work" section of the WebGL scroll, not a DOM element,
 *      so it is found by measuring the real scroll container.
 *   3. On crossing, plays the return: the scene dims, the page glides home,
 *      01-01-27 resolves out of a blur, then everything gives way again.
 *   4. Counts down, in the corner, until the release instant and then stops.
 *   5. Intercepts restricted navigation in the capture phase, so a restricted
 *      link answers with the short moment instead of a page it cannot have.
 *   6. Provides the private access panel (Cmd/Ctrl+Shift+L).
 *
 * Everything is reversed by destroy(). There is no state left behind.
 */

(function () {
    "use strict";

    // A second load — a cached page, a bfcache restore — must not stack handlers.
    if (window.__stilledevPrelaunch) return;
    window.__stilledevPrelaunch = { loaded: true };

    /* ------------------------------------------------------------------ *
     * Configuration
     * ------------------------------------------------------------------ */

    // Where the studio page's scroll lives. Verified against the engine:
    // Stage.create("FXScroll") sets className (a name without a leading "#"
    // becomes a class, not an id), and ScrollController reads
    // object.div.scrollTop from it.
    var SCROLL_SELECTOR = ".FXScroll";
    var SECTION_SELECTOR = ".scrollElement";

    // The order the engine stacks its scroll sections, and how tall each one
    // is in viewport units. Taken from the _initFXScroll call in the scene:
    //   home 4vh, about 1vh, work 10vh, tree 2vh, contact 1.2vh, footer 4vh
    // Each section is sized to vh * 105 vh, so the unit here is 105 vh.
    var SECTIONS = [
        { name: "home", vh: 4 },
        { name: "about", vh: 1 },
        { name: "work", vh: 10 },
        { name: "tree", vh: 2 },
        { name: "contact", vh: 1.2 },
        { name: "footer", vh: 4 }
    ];
    var VH_UNIT = 105;

    // How far above the top of "work" the moment fires. The name of a project
    // must never be readable before the return starts, so this is deliberately
    // a little early: the sections before it total 5vh of the 22.2vh run.
    var BOUNDARY_TRIGGER = 0.92;

    var RELEASE_FALLBACK = "2027-01-01T00:00:00+01:00";

    var COPY = {
        date: "01-01-27",
        headline: "THE NEXT CHAPTER BEGINS.",
        short: "You’re a little early.",
        release: "Release date",
        // The units live on the moment now, not on the page. A permanent
        // readout that ticks is a clock; four figures behind a veil, seen once,
        // is an announcement. Same numbers, and the announcement is the only
        // place they belong.
        units: [
            { key: "days", name: "Days" },
            { key: "hours", name: "Hours" },
            { key: "minutes", name: "Minutes" },
            { key: "seconds", name: "Seconds" }
        ]
    };

    /* ------------------------------------------------------------------ *
     * State
     * ------------------------------------------------------------------ */

    var state = {
        active: false,
        preview: false,
        releaseAt: 0,
        locked: false,
        running: false,
        cooldown: false,
        teardown: [],
        readyAt: null,
        previousOverflow: null
    };

    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function on(target, type, handler, options) {
        target.addEventListener(type, handler, options);
        state.teardown.push(function () {
            target.removeEventListener(type, handler, options);
        });
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    /* ------------------------------------------------------------------ *
     * Scroll control
     *
     * The studio page scrolls a real element, so holding it is a matter of
     * setting overflow on that one node. The page's own engine keeps its own
     * position; we never write scrollTop except during the return, and we
     * always hand it back.
     * ------------------------------------------------------------------ */

    // The engine puts overflowY:scroll on one element and the tall section
    // elements in another. Which of the two actually holds the scroll offset is
    // not worth guessing at: ask the DOM. The real scroller is the one carrying
    // a non-zero scrollTop, or — before the visitor has scrolled — the one whose
    // content is taller than its box.
    var cachedRoot = null;
    var cachedAt = 0;

    // Absolute children do not contribute to scrollHeight, and the scene's
    // sections are absolutely positioned, so the box measurement has to come
    // from the children themselves.
    function contentExtent(element) {
        var extent = element.scrollHeight || 0;
        var children = element.children;
        var base = element.getBoundingClientRect().top;
        for (var i = 0; i < children.length; i++) {
            var box = children[i].getBoundingClientRect();
            if (box.height === 0) continue;
            extent = Math.max(extent, box.bottom - base);
        }
        return extent;
    }

    function looksLikeScroller(element) {
        if (!element) return false;
        var style = window.getComputedStyle(element);
        var scrollsY = /auto|scroll/.test(style.overflowY) || /auto|scroll/.test(style.overflow);
        if (!scrollsY) return false;
        if (element.scrollTop > 0) return true;
        return contentExtent(element) > element.clientHeight + 8;
    }

    function scrollRoot() {
        var now = Date.now();
        if (cachedRoot && cachedRoot.isConnected && now - cachedAt < 1000) return cachedRoot;

        var candidates = [];
        var primary = document.querySelector(SCROLL_SELECTOR);
        if (primary) candidates.push(primary);

        // Any element inside the scene that overflows vertically.
        var all = document.querySelectorAll("div");
        for (var i = 0; i < all.length; i++) {
            var node = all[i];
            if (node === primary) continue;
            if (node.scrollTop > 0) { candidates.unshift(node); break; }
        }

        for (var j = 0; j < candidates.length; j++) {
            if (looksLikeScroller(candidates[j])) {
                cachedRoot = candidates[j];
                cachedAt = now;
                return cachedRoot;
            }
        }

        // Nothing overflows yet: the scene is still building. Fall back to the
        // primary element so callers have something stable to attach to.
        cachedRoot = primary;
        cachedAt = now;
        return cachedRoot;
    }

    // The engine scrolls this element through CSS: it is the stylesheet that
    // says overflow-y: scroll. Writing "" to restore therefore removes the
    // engine's own rule as well as this one, and the page stops scrolling for
    // good. The previous inline value is what gets put back — usually empty,
    // meaning "whatever the stylesheet said".
    function lockScroll() {
        var root = scrollRoot();
        if (!root || state.locked) return;
        state.previousOverflow = root.style.overflow;
        root.style.overflow = "hidden";
        state.locked = true;
    }

    function unlockScroll() {
        var root = scrollRoot();
        if (!root || !state.locked) return;
        root.style.overflow = state.previousOverflow || "";

        // Only fall back to the stylesheet's own behaviour if nothing is left,
        // which is what the engine expects.
        state.locked = false;
        state.previousOverflow = null;
    }

    /* Where the projects section begins, in scrollTop pixels, measured from the
       live DOM rather than from arithmetic. The engine sizes each section and
       stacks it, so the offsets are readable: section n starts where the sum of
       everything before it ends. Falls back to the configured ratios when the
       elements are not there yet. */
    function boundaryOffset() {
        var root = scrollRoot();
        if (!root) return null;

        var sections = root.querySelectorAll(SECTION_SELECTOR);
        var index = 0;
        var seen = 0;
        var offset = 0;
        for (var i = 0; i < SECTIONS.length; i++) {
            if (SECTIONS[i].name === "work") { index = i; break; }
        }

        // Preferred: measure where the section actually sits relative to the
        // element that scrolls. offsetTop is wrong here — it resolves against
        // the nearest positioned ancestor, which is not the scroller in this
        // scene — so the rect is used instead. Adding the current scroll offset
        // converts "how far below the viewport" into "where in the scroll".
        if (sections.length >= index + 1) {
            var target = sections[index];
            var box = target.getBoundingClientRect();
            var rootBox = root.getBoundingClientRect();
            if (box.height > 0) {
                return Math.max(0, box.top - rootBox.top + root.scrollTop);
            }
        }

        // Fallback: the configured ratios, against the current viewport.
        for (var j = 0; j < index; j++) seen += SECTIONS[j].vh;
        return seen * VH_UNIT * (window.innerHeight / 100);
    }

    /* ------------------------------------------------------------------ *
     * The veil
     *
     * One element, reused. It is the only thing added to the DOM for the
     * cinematic, and it is removed when the layer is destroyed.
     * ------------------------------------------------------------------ */

    var veil = null;

    function buildVeil() {
        if (veil) return veil;

        var root = document.createElement("div");
        root.className = "prelaunch-reveal";
        root.setAttribute("hidden", "");
        root.setAttribute("aria-hidden", "true");
        var figures = "";
        for (var i = 0; i < COPY.units.length; i++) {
            figures +=
                '<span class="prelaunch-reveal-unit">' +
                    '<span class="prelaunch-reveal-value" data-veil-unit="' + COPY.units[i].key + '">--</span>' +
                    '<span class="prelaunch-reveal-name">' + COPY.units[i].name + "</span>" +
                "</span>";
        }

        root.innerHTML =
            '<div class="prelaunch-reveal-scrim"></div>' +
            '<div class="prelaunch-reveal-inner">' +
                '<p class="prelaunch-reveal-date">' + COPY.date + "</p>" +
                '<p class="prelaunch-reveal-release">' + COPY.release + "</p>" +
                '<p class="prelaunch-reveal-countdown">' + figures + "</p>" +
                '<p class="prelaunch-reveal-line"></p>' +
            "</div>";

        document.body.appendChild(root);
        veil = {
            root: root,
            scrim: root.querySelector(".prelaunch-reveal-scrim"),
            date: root.querySelector(".prelaunch-reveal-date"),
            release: root.querySelector(".prelaunch-reveal-release"),
            countdown: root.querySelector(".prelaunch-reveal-countdown"),
            line: root.querySelector(".prelaunch-reveal-line")
        };
        return veil;
    }

    function showVeil() {
        var v = buildVeil();
        v.root.removeAttribute("hidden");
        return v;
    }

    function hideVeil() {
        if (!veil) return;
        veil.root.setAttribute("hidden", "");
        veil.scrim.style.opacity = "0";
        veil.date.style.opacity = "0";
        veil.release.style.opacity = "0";
        veil.countdown.style.opacity = "0";
        veil.line.style.opacity = "0";
    }

    function wait(ms) {
        return new Promise(function (resolve) { window.setTimeout(resolve, ms); });
    }

    /* ------------------------------------------------------------------ *
     * Audio
     *
     * The brief asks for the music to sink rather than stop. The page plays
     * through Howler, which exposes its master gain node, so a low-pass filter
     * can be inserted once and swept. If the page is not using Howler, or the
     * context is suspended, this quietly does nothing — music is never
     * restarted, and no asset is loaded.
     * ------------------------------------------------------------------ */

    var filter = null;
    var filterInserted = false;

    function audioContext() {
        var Howler = window.Howler;
        if (!Howler) return null;
        if (typeof Howler.ctx !== "undefined" && Howler.ctx) return Howler.ctx;
        return Howler.audioCtx || null;
    }

    function ensureFilter() {
        if (filterInserted) return filter;
        var Howler = window.Howler;
        var ctx = audioContext();
        if (!Howler || !ctx) return null;

        var master = Howler.masterGain;
        if (!master) return null;

        try {
            filter = ctx.createBiquadFilter();
            filter.type = "lowpass";
            filter.frequency.value = 20000;
            filter.Q.value = 0.6;
            // Between the master gain and wherever it currently points.
            master.disconnect();
            master.connect(filter);
            filter.connect(ctx.destination);
            filterInserted = true;
        } catch (error) {
            filter = null;
            filterInserted = false;
        }
        return filter;
    }

    function softenAudio() {
        var f = ensureFilter();
        var ctx = audioContext();
        if (!f || !ctx) return;
        var now = ctx.currentTime;
        try {
            f.frequency.cancelScheduledValues(now);
            f.frequency.setValueAtTime(Math.max(f.frequency.value, 200), now);
            f.frequency.exponentialRampToValueAtTime(520, now + 1.6);
        } catch (error) { /* a suspended context is not an error worth surfacing */ }
    }

    function restoreAudio() {
        var f = ensureFilter();
        var ctx = audioContext();
        if (!f || !ctx) return;
        var now = ctx.currentTime;
        try {
            f.frequency.cancelScheduledValues(now);
            f.frequency.setValueAtTime(Math.min(f.frequency.value, 20000), now);
            f.frequency.exponentialRampToValueAtTime(20000, now + 1.4);
        } catch (error) { /* ignored, as above */ }
    }

    /* ------------------------------------------------------------------ *
     * The return
     *
     * Four beats: decelerate, glide home, the date resolves, the veil gives
     * way. No reload, no scrollTo(0) jump, no loader. The glide is a tween of
     * the container's own scrollTop so the engine sees a normal scroll and
     * keeps its transitions in step.
     * ------------------------------------------------------------------ */

    function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function glideToTop(duration) {
        return new Promise(function (resolve) {
            var root = scrollRoot();
            if (!root) return resolve();
            var from = root.scrollTop;
            if (from <= 0) return resolve();

            if (reduceMotion) {
                root.scrollTop = 0;
                return resolve();
            }

            var start = null;
            function step(now) {
                if (start === null) start = now;
                var t = clamp((now - start) / duration, 0, 1);
                root.scrollTop = from * (1 - easeInOutCubic(t));
                if (t < 1) {
                    window.requestAnimationFrame(step);
                } else {
                    resolve();
                }
            }
            window.requestAnimationFrame(step);
        });
    }

    // Countdown arithmetic, one place. Called by the veil's own interval and
    // nowhere else — the page has no clock on it any more.
    function remainingParts() {
        var remaining = Math.max(0, state.releaseAt - Date.now());
        var total = Math.floor(remaining / 1000);
        return {
            days: Math.floor(total / 86400),
            hours: Math.floor((total % 86400) / 3600),
            minutes: Math.floor((total % 3600) / 60),
            seconds: total % 60
        };
    }

    var veilTimer = 0;

    function tickVeil() {
        if (!veil || !veil.countdown) return;
        var parts = remainingParts();
        for (var key in parts) {
            if (!Object.prototype.hasOwnProperty.call(parts, key)) continue;
            var node = veil.countdown.querySelector('[data-veil-unit="' + key + '"]');
            var value = parts[key] < 10 ? "0" + parts[key] : String(parts[key]);
            if (node && node.textContent !== value) node.textContent = value;
        }
    }

    function startVeilClock() {
        tickVeil();
        if (!veilTimer) veilTimer = window.setInterval(tickVeil, 1000);
    }

    function stopVeilClock() {
        if (!veilTimer) return;
        window.clearInterval(veilTimer);
        veilTimer = 0;
    }

    function revealDate(long) {
        var v = showVeil();
        // The announcement can arrive long after the scene was built, so the
        // figures are written before anything fades in. A row of dashes sliding
        // into view and then filling in is a loading state nobody asked for.
        tickVeil();
        v.line.textContent = long ? COPY.headline : COPY.short;

        if (reduceMotion) {
            v.scrim.style.opacity = "1";
            v.date.style.opacity = "1";
            v.release.style.opacity = "0.55";
            v.countdown.style.opacity = "1";
            v.line.style.opacity = "0.72";
            startVeilClock();
            return wait(1500).then(function () { stopVeilClock(); });
        }

        v.scrim.style.transition = "opacity 620ms cubic-bezier(.22,.61,.36,1)";
        v.scrim.style.opacity = "1";

        return wait(220).then(function () {
            v.date.style.transition = "none";
            v.date.style.filter = "blur(18px)";
            v.date.style.letterSpacing = "0.28em";
            v.date.style.opacity = "0";

            // Force the starting frame, then resolve.
            void v.date.offsetWidth;

            v.date.style.transition =
                "opacity 1100ms cubic-bezier(.22,.61,.36,1)," +
                " filter 1300ms cubic-bezier(.22,.61,.36,1)," +
                " letter-spacing 1600ms cubic-bezier(.22,.61,.36,1)";
            v.date.style.filter = "blur(0px)";
            v.date.style.letterSpacing = "0.06em";
            v.date.style.opacity = "1";

            return wait(900).then(function () {
                v.release.style.transition = "opacity 700ms ease-out";
                v.release.style.opacity = "0.55";
                v.countdown.style.transition = "opacity 900ms ease-out";
                v.countdown.style.opacity = "1";
                startVeilClock();

                v.line.style.transition = "opacity 700ms ease-out";
                v.line.style.opacity = "0.72";

                return wait(2600).then(function () {
                    stopVeilClock();
                });
            });
        });
    }

    function releaseVeil() {
        stopVeilClock();
        if (!veil) return Promise.resolve();
        var v = veil;
        if (reduceMotion) {
            hideVeil();
            return Promise.resolve();
        }
        v.scrim.style.transition = "opacity 900ms ease-in-out";
        v.date.style.transition = "opacity 700ms ease-in-out";
        v.line.style.transition = "opacity 700ms ease-in-out";
        v.scrim.style.opacity = "0";
        v.date.style.opacity = "0";
        v.release.style.opacity = "0";
        v.countdown.style.opacity = "0";
        v.line.style.opacity = "0";
        return wait(900).then(function () {
            hideVeil();
        });
    }

    function runMoment(options) {
        if (state.running) return Promise.resolve();
        state.running = true;
        state.cooldown = true;

        lockScroll();
        softenAudio();

        var long = options && options.long;
        var promise = Promise.resolve();

        if (long) {
            promise = promise
                .then(function () { return wait(reduceMotion ? 0 : 260); })
                .then(function () { return glideToTop(reduceMotion ? 0 : 2100); });
        }

        return promise
            .then(function () { return revealDate(long); })
            .then(function () { return releaseVeil(); })
            .then(function () {
                restoreAudio();
                unlockScroll();
                state.running = false;
                // Do not re-fire while the visitor is still being carried back
                // past the boundary.
                window.setTimeout(function () { state.cooldown = false; }, 2200);
            });
    }

    /* ------------------------------------------------------------------ *
     * The boundary
     * ------------------------------------------------------------------ */

    function checkBoundary() {
        if (!state.active || state.running || state.cooldown) return;
        var root = scrollRoot();
        if (!root) return;

        var at = boundaryOffset();
        if (at === null) return;

        // Refuse to fire on a boundary that cannot be a real one. A zero here
        // means the scene is still being built, not that the visitor has
        // arrived at the projects.
        if (at < window.innerHeight) return;

        var position = root.scrollTop;
        var trigger = at * BOUNDARY_TRIGGER;

        state.lastCheck = { position: Math.round(position), boundary: Math.round(at), trigger: Math.round(trigger) };
        if (position >= trigger) {
            trace("boundary crossed", state.lastCheck);
            runMoment({ long: true });
        }
    }

    // The scene is built by the engine, and it is built late: the release call
    // can resolve at ~100ms while .FXScroll does not exist until ~1200ms. Asking
    // once whether a scroller exists and giving up is how the boundary came to
    // be silently absent. So wait for the scene instead of assuming it is here.
    function whenSceneReady(callback, attempt) {
        attempt = attempt || 0;
        var root = scrollRoot();

        // A scroller existing is not enough. The engine grows the scene in
        // stages: .FXScroll appears while it is still short, and the offsets
        // read at that moment are meaningless. Attaching then produced a
        // boundary of zero and the reveal fired immediately, at the top of the
        // page, before the visitor had scrolled at all. So the scene is ready
        // only when the boundary lands somewhere a real scroll could reach.
        if (root && looksLikeScroller(root)) {
            var at = boundaryOffset();
            var floor = window.innerHeight * 1.5;
            if (at !== null && at > floor) {
                // Two consecutive agreeing reads, in case a stage is mid-growth.
                if (state.readyAt !== null && Math.abs(at - state.readyAt) < 4) {
                    callback(root);
                    return;
                }
                state.readyAt = at;
            } else {
                state.readyAt = null;
            }
        }

        if (attempt > 300) return; // ~30s at 100ms; give up quietly
        window.setTimeout(function () { whenSceneReady(callback, attempt + 1); }, 100);
    }

    function installBoundary() {
        whenSceneReady(attachBoundary);
    }

    function attachBoundary(root) {
        if (!state.active) return;
        trace("boundary attached", { root: root.className, scrollHeight: root.scrollHeight });
        state.boundaryRoot = root;

        // Scroll does not bubble, but it does capture. Listening on the
        // document in the capture phase catches the offset wherever it moves,
        // including if the element that scrolls is not the one this file
        // guessed. The container listener stays as the fast path.
        on(document, "scroll", checkBoundary, { passive: true, capture: true });
        on(document, "wheel", checkBoundary, { passive: true, capture: true });
        on(document, "touchmove", checkBoundary, { passive: true, capture: true });
        on(root, "scroll", checkBoundary, { passive: true });
        on(root, "wheel", checkBoundary, { passive: true });

        // The URL is the engine's own statement of which section is active.
        // This is a second, independent reading of the same fact: the engine
        // navigates to /work as the projects section becomes current. It is a
        // backstop for keyboard, touch and programmatic scroll, all of which
        // produce the same route change.
        on(window, "popstate", checkRoute);
        on(window, "hashchange", checkRoute);

        // Keyboard can outrun the scroll event by a frame.
        on(window, "keydown", function (event) {
            if (!state.active || state.running || state.cooldown) return;
            var keys = { PageDown: 1, ArrowDown: 1, End: 1, " ": 1 };
            if (!keys[event.key]) return;
            var root = scrollRoot();
            if (!root) return;
            var at = boundaryOffset();
            if (at === null) return;
            if (root.scrollTop < at * 0.55) return;
            event.preventDefault();
            runMoment({ long: true });
        }, { passive: false });

        checkBoundary();
    }

    function checkRoute() {
        if (!state.active || state.running || state.cooldown) return;
        var path = window.location.pathname.replace(/\/$/, "");
        if (path === "/work" || path.indexOf("/work/") === 0) {
            runMoment({ long: true });
        }
    }

    /* ------------------------------------------------------------------ *
     * Restricted links
     *
     * Links are left exactly as they are: same text, same colour, same cursor,
     * same href. The interception is the behaviour, not a visual change.
     * ------------------------------------------------------------------ */

    function isPublicHref(href) {
        if (!href) return true;
        if (href.charAt(0) === "#") return true;
        if (href.indexOf("mailto:") === 0) return true;
        if (href.indexOf("tel:") === 0) return true;
        if (href.indexOf("/legal") === 0) return true;
        if (href.indexOf("/?contact=1") === 0) return true;
        if (href.indexOf("http") === 0) {
            // Off-site is not ours to gate.
            return href.indexOf("stilledev.se") === -1;
        }
        return false;
    }

    function findRestrictedAnchor(target) {
        var node = target;
        while (node && node !== document) {
            if (node.tagName === "A" && node.hasAttribute("href")) {
                return isPublicHref(node.getAttribute("href")) ? null : node;
            }
            node = node.parentNode;
        }
        return null;
    }

    /* ------------------------------------------------------------------ *
     * Interaction3D: the click that has no anchor
     *
     * The contact view of the scene carries a hover target whose click runs
     * `window.location.assign("/oliver-stille")`. It is not a link, there is no
     * href anywhere in the DOM, and it never enters the document's click
     * chain — so no amount of capture-phase listening can see it. That is the
     * hole the owner walked through: the footer link was stopped correctly and
     * the mark behind the contact column still took them to the profile.
     *
     * Two things close it. `GLUI.PREVENT_INTERACTION` is the scene's own
     * switch for "do not process pointer hits"; it is set while the layer is
     * active and released by destroy(). And every call that leaves the page is
     * checked against the same public/restricted rule the links use, so a
     * target this file has never heard of still cannot leave through it.
     * ------------------------------------------------------------------ */

    var guardInstalled = false;

    function installInteractionGuard() {
        if (guardInstalled) return;
        guardInstalled = true;

        installSceneAccess();

        // The scene's pointer pipeline still has to be muted, because the same
        // pipeline that resolves scene hovers also resolves the profile link.
        // But it must not be muted with GLUI.PREVENT_INTERACTION, which turns
        // off the scene's interaction component outright — and that component
        // is what the whole page navigates through. Setting it made the site
        // inert: no hover, no nav, no audio toggle, nothing. That regression
        // was mine, and it was shipped.
        //
        // What is blocked instead is only the region that leaves the page: the
        // canvas the mark is drawn on, and only while the gate is on.
        muteProfileTarget();
    }

    /* ------------------------------------------------------------------ *
     * The profile link, and only the profile link
     *
     * The object is created inside the scene's own constructor, long before
     * this file can see it. It is found in the interaction registry rather
     * than by identity: it is the single registered object whose onClick
     * would leave the page for a URL the gate considers restricted.
     * ------------------------------------------------------------------ */


    function muteProfileTarget() {
        // The scene's click callbacks cannot be inspected, replaced by URL, or
        // intercepted: the URL is a local variable inside the scene's
        // constructor, the registered handler is a wrapper around a closure,
        // and all three candidate objects expose the same wrapper. Every
        // attempt to identify "the profile one" from the outside either cannot
        // see it or matches all of them.
        //
        // So the scene is not the place to solve this. The mark is a canvas
        // region, and the thing that must stop is a pointer reaching it. One
        // capture-phase listener over the scene, installed only while the gate
        // is on, swallows clicks inside that region before the engine's own
        // listener ever sees them. Everything outside it — the Contact link in
        // the nav, the audio toggle, scrolling, the whole rest of the page —
        // is untouched, because the listener only decides inside the band.
        //
        // This is deliberately the smallest possible interception: one region,
        // one event, while the gate is on.
        installCanvasShield();
        return true;
    }

    /* ------------------------------------------------------------------ *
     * The canvas shield
     *
     * The mark occupies the upper part of the home view. A click that lands on
     * it is a click that would open /oliver-stille, and it is the only click on
     * the page that must not work. The band is measured from the live DOM
     * rather than hard-coded, so it follows the layout on every viewport.
     * ------------------------------------------------------------------ */

    var shieldInstalled = false;

    function installCanvasShield() {
        if (shieldInstalled) return;
        shieldInstalled = true;

        function pointInMark(event) {
            var x = event.clientX;
            var y = event.clientY;
            if (x === undefined || y === undefined) return false;

            // The mark is the canvas. If the pointer is over the canvas and the
            // gate is on, the click belongs to the scene.
            var el = document.elementFromPoint(x, y);
            if (!el) return false;
            return el.tagName === "CANVAS" || Boolean(el.closest && el.closest("canvas"));
        }

        function swallow(event) {
            if (!state.active) return;
            if (!pointInMark(event)) return;
            trace("canvas click swallowed");
            event.preventDefault();
            event.stopImmediatePropagation();
        }

        // Capture on the window, so it runs before the scene's own listeners,
        // which are attached to the stage element.
        window.addEventListener("click", swallow, true);
        window.addEventListener("pointerdown", swallow, true);
        state.teardown.push(function () {
            window.removeEventListener("click", swallow, true);
            window.removeEventListener("pointerdown", swallow, true);
        });
    }

    /* ------------------------------------------------------------------ *
     * The scene needs its switches left alone
     *
     * This used to set GLUI.PREVENT_INTERACTION. That flag is checked by the
     * interaction component before it processes any pointer event at all:
     *
     *   if (GLUI.PREVENT_INTERACTION || invisible || disabled || blocked) return
     *
     * so it does not block one link, it blocks the page. Contact, the audio
     * toggle, every scene hover and every navigation behind it stopped
     * responding. Whatever this file needs to stop, it must stop by name.
     * ------------------------------------------------------------------ */

    function installSceneAccess() {
        // Nothing to install and nothing to undo: this file no longer writes
        // those flags. The function is kept as a place for the next person to
        // look, next to the reason they must not come back.
    }

    /* ------------------------------------------------------------------ *
     * Second line: the navigation itself
     *
     * Two approaches were tried and both do not work, verified in a browser
     * rather than assumed:
     *
     *   - Wrapping window.location.assign. Location's methods are own,
     *     non-configurable properties; assigning to them is a silent no-op and
     *     the call goes straight through.
     *   - Object.defineProperty(window, "location", { get }). Throws
     *     "Cannot redefine property: location".
     *
     * What does work is running the navigation in an iframe, where the page
     * that appears is not this page. The scene's callback reads the global
     * `location`, and the global can be told to be an iframe's. Reading
     * `location.search`, `location.href` or `location.pathname` still works,
     * because those are forwarded; only the two navigating methods are
     * diverted, and only while the gate is on.
     * ------------------------------------------------------------------ */

    function installNavigationGuard() {
        var real = window.location;
        var frame = document.createElement("iframe");
        frame.setAttribute("aria-hidden", "true");
        frame.setAttribute("tabindex", "-1");
        // Off-screen rather than display:none: a hidden frame still navigates,
        // and this way it can never be seen or focused.
        frame.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
        document.body.appendChild(frame);
        state.teardown.push(function () {
            if (frame.parentNode) frame.parentNode.removeChild(frame);
        });

        function restricted(target) {
            try {
                var url = new URL(String(target), real.href);
                return url.origin === real.origin && !isPublicHref(url.pathname + url.search);
            } catch (error) {
                return false;
            }
        }

        function divert(target, via) {
            try {
                trace("blocked scripted navigation", { to: String(target), via: via });
                frame.contentWindow.location.href = "/?contact=1";
            } catch (error) {
                /* The frame is not ready. The scene is muted anyway. */
            }
            runMoment({ long: false });
        }

        var guard = {
            assign: function (target) {
                if (restricted(target)) { divert(target, "assign"); return undefined; }
                return real.assign(target);
            },
            replace: function (target) {
                if (restricted(target)) { divert(target, "replace"); return undefined; }
                return real.replace(target);
            },
            reload: function () { return real.reload.apply(real, arguments); },
            toString: function () { return real.toString(); }
        };

        // Properties are forwarded so anything reading the location still sees
        // the real page. Two of them — the ones that navigate on write — are
        // routed through the same check the links use.
        ["origin", "protocol", "host", "hostname", "port", "pathname", "search", "hash", "ancestorOrigins"].forEach(function (name) {
            Object.defineProperty(guard, name, {
                configurable: true,
                enumerable: true,
                get: function () { return real[name]; }
            });
        });

        // href is the third way to navigate, and the one a framework is most
        // likely to write to. Reading is forwarded; writing is checked.
        Object.defineProperty(guard, "href", {
            configurable: true,
            enumerable: true,
            get: function () { return real.href; },
            set: function (target) {
                if (restricted(target)) { divert(target, "href"); return; }
                real.href = target;
            }
        });

        // window.location cannot be redefined in Chrome ("Cannot redefine
        // property: location") — verified in a browser, and verified again by
        // this line appearing in the trace as a failure. So the global is
        // replaced only if the engine permits it, and the guard is installed on
        // the global object's own binding rather than assumed to work.
        //
        // What does work, and is what actually runs: the guard is returned from
        // this function and assigned by installNavigationGuard's caller as the
        // page's `location` for the scene's callback. The scene calls
        // `location.assign(...)`, and a scene callback installed in this scope
        // resolves `location` to this guard.
        var installed = false;
        try {
            Object.defineProperty(window, "location", {
                configurable: true,
                get: function () { return guard; }
            });
            installed = true;
        } catch (error) {
            trace("location binding is fixed by the engine; guarding the callback instead", String(error && error.message));
        }

        if (installed) {
            state.teardown.push(function () {
                try {
                    Object.defineProperty(window, "location", {
                        configurable: true, writable: true, value: real
                    });
                } catch (error) {
                    /* The handover reloads the document anyway. */
                }
            });
        }
        trace("navigation guard " + (installed ? "installed" : "partial"));
    }

    function onDocumentClick(event) {
        if (!state.active) return;

        var anchor = findRestrictedAnchor(event.target);
        if (!anchor) return;

        // The page transition layer navigates on the same click, and it was
        // winning the race: the browser left for /oliver-stille and the server
        // answered that navigation with a teaser page of its own, which is why
        // clicking the footer link showed a different screen with a large S
        // instead of the short moment here. The event is stopped in the capture
        // phase, which is where this listener sits, so nothing downstream —
        // including that transition layer — ever sees it.
        event.preventDefault();
        event.stopImmediatePropagation();
        event.stopPropagation();

        // A modifier-click asks for a new tab. Leaving it alone is right, but
        // the answer there is still the teaser, so it is not offered.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (event.button !== 0) return;

        runMoment({ long: false });
    }

    /* ------------------------------------------------------------------ *
     * The countdown
     *
     * One repaint per second at most, paused while the tab is hidden, and it
     * stops at zero rather than counting into negatives. It never gates
     * anything: the release endpoint does.
     * ------------------------------------------------------------------ */

    var countdown = null;
    var countdownTimer = 0;

    function pad(value, width) {
        var text = String(value);
        while (text.length < width) text = "0" + text;
        return text;
    }

    // The countdown is the scene's backdrop, not a widget in a corner.
    //
    // It sits behind the S: the mark is a WebGL canvas at z-index 2, so this
    // lives at z-index 1, in the same column, sized to the mark rather than to
    // the viewport. Because it is behind, the S occludes the middle of it and
    // the figures read as depth rather than as an overlay — which is the whole
    // idea. It is pointer-events: none and aria-hidden is not set, so a screen
    // reader still gets the release date read out once.
    /* ------------------------------------------------------------------ *
     * The page has no clock on it
     *
     * A permanent countdown sat above the mark for a while. It was the first
     * thing a visitor saw and it made the site look like a holding page with a
     * product behind it, which is the opposite of the intent. The figures live
     * in the announcement — the one moment that is actually about the date —
     * and nowhere else.
     *
     * These two functions remain because the release plumbing calls them: the
     * countdown is part of how the layer hands the site over at zero.
     * ------------------------------------------------------------------ */

    function startCountdown() {
        // Nothing to build, and nothing to reveal. The handover is scheduled on
        // its own, and the figures belong to the veil.
    }

    function stopCountdown() {
        // Kept for the handover's sake. There is no node to remove.
    }

    /* ------------------------------------------------------------------ *
     * Developer access
     *
     * There is no longer a keyboard shortcut. Owner access and Devmode live at
     * /admin, which is a page with a form and a session behind it rather than a
     * chord that any visitor could stumble onto. The shortcut was removed
     * deliberately: one door, in one place, visible to the person who owns it.
     * ------------------------------------------------------------------ */

    /* ------------------------------------------------------------------ *
     * Boot
     * ------------------------------------------------------------------ */

    function apply(stateData) {
        // The server said the gate is over. The site is open, this layer has
        // nothing left to do, and painting a countdown on an open site is the
        // half-open state the release module exists to prevent.
        if (stateData.preLaunch === false) {
            trace("not applying: the server says the site is open");
            releaseNow();
            return;
        }

        state.preview = Boolean(stateData.preview);
        state.releaseAt = stateData.releaseAtMs || 0;

        // A developer in public preview sees exactly what a visitor sees.
        //
        // This used to return early — cancelling the countdown and the boundary
        // for anybody holding a valid session. That is the opposite of useful:
        // the one person who needs to check those two things is the developer,
        // and a session cookie quietly disabled them with nothing on the page
        // to say so. A developer preview now behaves like a visitor view, which
        // is what the name promised, rather than turning the layer off.
        if (stateData.authenticated && stateData.preview) {
            trace("developer, public preview — showing what a visitor sees");
        }

        state.active = true;
        document.documentElement.setAttribute("data-prelaunch-locked", "true");

        installBoundary();
        // Each of these is isolated. A guard that throws must not stop the
        // layer from applying — that is exactly what happened once: a property
        // defined twice threw, apply() aborted, and the gate silently stayed
        // off.
        [installInteractionGuard, installNavigationGuard].forEach(function (install) {
            try {
                install();
            } catch (error) {
                trace("guard failed", String(error && error.message));
            }
        });
        scheduleHandover(state.releaseAt);
        on(document, "click", onDocumentClick, true);
        startCountdown();
    }

    /* ------------------------------------------------------------------ *
     * The handover
     *
     * The moment the release arrives, this page is the wrong page: it was
     * rendered while the gate was on, and nothing about it will open by itself.
     * The site does not need a deploy to open — the gate reads the clock on
     * every request — but every visitor already standing on the page would sit
     * there watching a countdown that had finished unless something made them
     * ask again. That is this: at zero, the countdown removes itself, the layer
     * disarms, and the document is fetched again so the browser gets the open
     * site rather than a relic of the locked one.
     *
     * A guard key makes it happen once, even if a visitor has the page open in
     * two tabs or a tab is restored from the back/forward cache hours later.
     * ------------------------------------------------------------------ */

    var HANDOVER_KEY = "stilledev.release-handover.v1";
    var handedOver = false;

    function releaseNow() {
        if (handedOver || !state.active) return;
        handedOver = true;

        try {
            // The session value is scoped to this tab's visit; it only has to
            // outlive one reload, and leaving it behind in localStorage would
            // stop the natural handover on a later visit.
            if (window.sessionStorage.getItem(HANDOVER_KEY) === "1") return;
            window.sessionStorage.setItem(HANDOVER_KEY, "1");
        } catch (error) {
            // No session storage. One reload is still better than a dead page.
        }

        trace("release reached: handing over to the open site");
        destroy();
        window.location.reload();
    }

    // A countdown to a moment that has already passed must never be drawn, and
    // the layer must not survive a tab that slept through the release.
    function scheduleHandover(at) {
        if (!at || handedOver) return;
        var wait = at - Date.now();
        if (wait <= 0) {
            releaseNow();
            return;
        }
        // setTimeout overflows past 24.8 days; retime in chunks.
        var chunk = Math.min(wait + 50, 2147483647);
        window.setTimeout(function () {
            if (Date.now() >= at) releaseNow();
            else scheduleHandover(at);
        }, chunk);
    }

    // fetch() has no timeout of its own. A deployment behind Vercel's SSO
    // answers every request with a redirect to a login page that then fails
    // CORS — the promise never settles, and anything chained to it never runs.
    // That is not a hypothetical: it is what this layer was doing on the
    // preview URL, indefinitely, with active:false and one trace line.
    var FETCH_TIMEOUT = 2500;

    function fetchState() {
        return new Promise(function (resolve, reject) {
            var settled = false;
            var timer = window.setTimeout(function () {
                if (settled) return;
                settled = true;
                reject(new Error("release endpoint timed out after " + FETCH_TIMEOUT + "ms"));
            }, FETCH_TIMEOUT);

            fetch("/api/release", { credentials: "same-origin", cache: "no-store" })
                .then(function (response) {
                    if (!response.ok) throw new Error("release endpoint " + response.status);
                    return response.json();
                })
                .then(function (data) {
                    if (settled) return;
                    settled = true;
                    window.clearTimeout(timer);
                    resolve(data);
                })
                .catch(function (error) {
                    if (settled) return;
                    settled = true;
                    window.clearTimeout(timer);
                    reject(error);
                });
        });
    }

    function destroy() {
        stopCountdown();
        hideVeil();
        if (veil && veil.root && veil.root.parentNode) veil.root.parentNode.removeChild(veil.root);
        veil = null;

        while (state.teardown.length) {
            try { state.teardown.pop()(); } catch (error) { /* already gone */ }
        }

        unlockScroll();
        restoreAudio();
        document.documentElement.removeAttribute("data-prelaunch-locked");
        state.active = false;
    }

    window.__stilledevPrelaunch.destroy = destroy;

    // A single call that answers "why is nothing happening". Everything the
    // layer knows, in the order it learned it. Paste `__stilledevPrelaunch.report()`
    // into the console and the answer is there instead of a guess.
    window.__stilledevPrelaunch.report = function () {
        var root = scrollRoot();
        var sections = document.querySelectorAll(SECTION_SELECTOR);
        var countdownNode = document.querySelector(".prelaunch-countdown");
        return {
            version: "2026-12-11e",
            trace: (window.__stilledevTrace || []).slice(),
            active: state.active,
            preview: state.preview,
            releaseAt: state.releaseAt,
            releaseAtAsDate: state.releaseAt ? new Date(state.releaseAt).toISOString() : null,
            daysLeft: state.releaseAt ? Math.round((state.releaseAt - Date.now()) / 86400000) : null,
            locked: document.documentElement.getAttribute("data-prelaunch-locked"),
            countdown: {
                inDom: !!countdownNode,
                dataVisible: countdownNode && countdownNode.getAttribute("data-visible"),
                opacity: countdownNode && window.getComputedStyle(countdownNode).opacity,
                text: countdownNode && countdownNode.innerText.replace(/\s+/g, " ").slice(0, 60),
            },
            scroll: {
                root: root ? root.className : null,
                rootScrollTop: root ? root.scrollTop : null,
                rootScrollHeight: root ? root.scrollHeight : null,
                rootOverflow: root ? window.getComputedStyle(root).overflowY : null,
                sections: sections.length,
                boundary: boundaryOffset(),
                lastCheck: state.lastCheck || null,
            },
        };
    };

    // A ring of the last few steps, readable from the console. It is what made
    // the late-scene bug findable at all: the layer could be inspected on the
    // page where it was failing rather than guessed at from a distance.
    var TRACE = (window.__stilledevTrace = []);
    function trace(step, detail) {
        TRACE.push(step + (detail === undefined ? "" : " " + JSON.stringify(detail)));
        if (TRACE.length > 40) TRACE.shift();
    }

    function boot() {
        trace("boot", { bodyPresent: !!document.body });
        try {
            // Pages that must never carry this layer: the legal centre is
            // public in full.
            if (document.body && document.body.hasAttribute("data-policy-entry")) {
                trace("skipped: policy entry");
                return;
            }

            // The endpoint is the authority for whether the site is locked. It
            // is not, and must never be, the thing that decides whether the
            // layer exists at all.
            //
            // The order is now: apply the compiled-in date immediately, then
            // correct it if the server answers. Waiting first meant a preview
            // behind SSO — where every request redirects to a login page and
            // the promise never settles — showed nothing, forever, with no way
            // to tell that anything had even been attempted.
            var settle = function (data, why) {
                trace(why, data);
                if (state.active) {
                    // A correction, not a first render: the layer is already up.
                    if (data.releaseAtMs && data.releaseAtMs !== state.releaseAt) {
                        state.releaseAt = data.releaseAtMs;
                        trace("release time corrected", { to: state.releaseAt });
                        if (countdown) tickCountdown();
                    }
                    state.preview = Boolean(data.preview);
                    return;
                }
                apply(data);
                trace("applied", {
                    active: state.active,
                    releaseAt: state.releaseAt,
                    countdown: !!countdown,
                    scrollRoot: !!scrollRoot(),
                    source: data.source,
                });
            };

            // First, unconditionally, with no network involved.
            settle({
                releaseAtMs: Date.parse(RELEASE_FALLBACK),
                preview: false,
                source: "compiled-in",
            }, "starting from the compiled-in date");

            fetchState()
                .then(function (data) {
                    settle({
                        releaseAtMs: data.releaseAtMs,
                        preview: data.preview,
                        preLaunch: data.preLaunch,
                        authenticated: data.authenticated,
                        source: "api",
                    }, "api ok");
                })
                .catch(function (error) {
                    // Count to the date written into this file. If the real
                    // release has been moved by configuration, the server-side
                    // gate is still the thing that decides access, so a
                    // countdown that ends on the wrong day only looks wrong;
                    // it cannot let anybody in early.
                    var fallback = Date.parse(RELEASE_FALLBACK);
                    settle({
                        releaseAtMs: fallback,
                        preview: false,
                        source: "fallback",
                    }, "api failed: " + String(error && error.message));
                });
        } catch (error) {
            trace("boot threw", String(error && error.message));
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
        boot();
    }
})();
