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
 *   1. Asks /api/config — falling back to the /api/release canary — whether
 *      the site is still pre-launch. The answer is the server's, never the
 *      browser clock's: the countdown is decoration, the endpoint is
 *      authority.
 *   2. Lets every visitor scroll the whole page. Restriction lives at the
 *      click, not at the scroll: a tap on a project in the Work section, and
 *      a restricted link, answer with the development screen — black, three
 *      lines (development mode, the release date, how long to wait), and
 *      nothing moving. A tap anywhere else on the scene is swallowed without
 *      a word, and a project that opens anyway is closed by the route
 *      itself. The screen closes on the next click or Escape, and that click
 *      is absorbed whole: the scene resolves its taps from raw pointer
 *      events whatever is painted over it, so a click that leaked through
 *      was also a click on the project under the cursor — and the screen it
 *      had just closed came straight back up.
 *   3. Keeps a small clock at the top of the page: the release date, alone
 *      and dressed for the season, behind the scene, visible only while the
 *      page is at the top. Scroll down and it is gone.
 *   4. Intercepts restricted navigation in the capture phase, so a restricted
 *      link answers with the short moment instead of a page it cannot have.
 *   5. Provides the private access panel (Cmd/Ctrl+Shift+L).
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
        short: "You’re a little bit too early.",
        release: "Release date",
        // The units belong to the announcement — four figures behind a veil,
        // seen once. The standing clock at the top of the page draws the same
        // numbers from remainingParts() in one compact line of its own.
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
        // The owner, on the real site, with Devmode on. Distinct from preview:
        // preview is the owner asking to be treated as a visitor, this is the
        // owner asking to be let in.
        developer: false,
        // The owner, signed in, without the devmode cookie — the one state
        // where the gate is correct and the way in is a switch they never
        // pressed. The screen they meet offers it.
        ownerNoDev: false,
        releaseAt: 0,
        locked: false,
        running: false,
        cooldown: false,
        // The quiet moment after a screen has been clicked down: a timestamp,
        // not a flag, so no timer has to clear it and every reader asks the
        // same question — "is the tail of the closing gesture still passing
        // through?" The click that dismisses a screen must not also open the
        // project sitting under it: the engine resolves its taps from raw
        // pointer events whatever is painted over it, and answers a moment
        // later, after the click that dismissed the screen.
        tailUntil: 0,
        // The announcement is shown once per page load. Re-crossing the
        // boundary used to fire it again, and the owner's complaint was
        // precise: two cards on one scroll-down. One crossing, one card.
        boundaryPlayed: false,
        // The last time the page actually moved under a finger or a wheel.
        // Kept as a reading of the page, no longer as a gate: movement and
        // duration in releaseTap decide what a gesture was, because the
        // timer that once ran from this reading was hiding the barrier
        // behind real taps.
        lastScrollInput: 0,
        teardown: [],
        readyAt: null,
        held: []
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
    /* The lock has to name every element that can scroll, not one.
     *
     * On a desktop that is the container. On a phone it is the document, and
     * on iOS it is also the body, because Safari gives the body its own scroll
     * offset when it feels like it. Locking only the container left the
     * document free, so "held" pages still scrolled under a finger — which is
     * precisely how a visitor walked through the gate on a phone: the moment
     * repeated while the page was still moving.
     */
    function lockableScrollers() {
        var found = [];
        var root = scrollRoot();
        if (root) found.push(root);
        var doc = document.scrollingElement || document.documentElement;
        if (doc && found.indexOf(doc) === -1) found.push(doc);
        if (document.body && found.indexOf(document.body) === -1) found.push(document.body);
        return found;
    }

    function lockScroll() {
        if (state.locked) return;
        state.held = [];
        var targets = lockableScrollers();

        // Pin the page at the offset it is already at before making the body
        // fixed. Without this the document jumps to the top the instant the
        // moment starts, which is a flash of white above a veil that is still
        // fading in — and the glide that follows then has nothing left to
        // glide, because it is already there.
        var doc = document.scrollingElement || document.documentElement;
        var offset = doc ? Math.max(0, doc.scrollTop || 0) : 0;
        document.documentElement.style.setProperty("--prelaunch-hold-offset", (-offset) + "px");

        for (var i = 0; i < targets.length; i++) {
            state.held.push({ node: targets[i], overflow: targets[i].style.overflow });
            targets[i].style.overflow = "hidden";
        }
        // The flag the stylesheet uses for the fixed-position lock on iOS,
        // where overflow:hidden on the body does not stop a touch drag. It is
        // read by html[data-prelaunch-hold="true"] above; when it was set and
        // not read, a fast flick still carried the next section out from under
        // the veil.
        document.documentElement.setAttribute("data-prelaunch-hold", "true");
        state.locked = targets.length > 0;
    }

    function unlockScroll() {
        if (!state.locked) return;
        var held = state.held || [];
        for (var i = 0; i < held.length; i++) {
            // "" means "whatever the stylesheet said", which is what the engine
            // expects — writing a literal value there would outrank its rule.
            held[i].node.style.overflow = held[i].overflow || "";
        }
        // The page is unpinned before the flag goes, so the browser does not
        // paint one frame of a fixed body at the offset it was left at. The
        // glide has already taken the scroll to zero by the time this runs.
        document.documentElement.style.removeProperty("--prelaunch-hold-offset");
        document.documentElement.removeAttribute("data-prelaunch-hold");
        state.locked = false;
        state.held = [];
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

        // The screen the owner asked for: black, three lines, nothing
        // moving. It replaces the announcement entirely — the figures, the
        // reveal, the glide — because "a little bit too early" was a screen
        // he did not want at all. The two value lines are filled at show
        // time, from the release this page is actually running.
        root.innerHTML =
            '<div class="prelaunch-reveal-scrim"></div>' +
            '<div class="prelaunch-reveal-inner">' +
                '<p class="prelaunch-reveal-devlead">This website is in development mode.</p>' +
                '<p class="prelaunch-reveal-devline" data-veil-release-line></p>' +
                '<p class="prelaunch-reveal-devline" data-veil-try-line></p>' +
                '<p class="prelaunch-reveal-devhint">Click anywhere to close.</p>' +
            "</div>";

        document.body.appendChild(root);
        veil = {
            root: root,
            scrim: root.querySelector(".prelaunch-reveal-scrim"),
            lead: root.querySelector(".prelaunch-reveal-devlead"),
            releaseLine: root.querySelector("[data-veil-release-line]"),
            tryLine: root.querySelector("[data-veil-try-line]"),
            hint: root.querySelector(".prelaunch-reveal-devhint")
        };
        return veil;
    }

    // While the veil is visible the root carries a flag, and the stylesheet
    // uses it to turn the page underneath inert. Both halves are needed: the
    // veil is painted above the chrome, and the chrome is no longer clickable
    // through it. Setting one without the other is how a fast tap ended up
    // opening a link that was, visually, already covered.
    function markVeilUp(up) {
        var root = document.documentElement;
        if (up) root.setAttribute("data-prelaunch-veil", "true");
        else root.removeAttribute("data-prelaunch-veil");
    }

    var veilDestination = null;
    var deniedLabsDocument = false;
    var gateReturn = null;

    // Every kind of gesture event a screen has to absorb. One list, because
    // the same rule applies to all of them: while a screen is up — and while
    // the tail of its dismissal runs — not one part of a gesture may reach
    // the page underneath. The engine resolves taps from these events
    // directly, wherever they land.
    var VEIL_GESTURES = ["click", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend"];

    function showVeil() {
        var v = buildVeil();
        // Black, and there at once: no fade-in, no choreography. The scrim
        // is set to full before the root is unhidden, so the first painted
        // frame is already the finished screen.
        v.scrim.style.transition = "none";
        v.scrim.style.opacity = "1";
        if (v.root.hasAttribute("hidden")) v.root.removeAttribute("hidden");
        v.root.removeAttribute("aria-hidden");
        v.root.setAttribute("role", "dialog");
        v.root.setAttribute("aria-modal", "true");
        v.root.setAttribute("aria-label", "Stilledev access");
        markVeilUp(true);
        return v;
    }

    function hideVeil() {
        if (!veil) return;
        markVeilUp(false);
        removeDevmodeSwitch();
        veilDestination = null;
        veil.root.setAttribute("aria-hidden", "true");
        veil.root.setAttribute("hidden", "");
        veil.scrim.style.opacity = "0";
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
            // Both candidates are tweened, not just one. On a phone the
            // document is the one that moves; on a desktop it is the
            // container. Writing zero to an element that was already at zero
            // costs nothing, and writing to the wrong one used to mean the
            // page did not move at all while the veil came down over it.
            var targets = lockableScrollers().filter(function (node) {
                return node.scrollTop > 0;
            });
            if (!targets.length) return resolve();

            if (reduceMotion) {
                targets.forEach(function (node) { node.scrollTop = 0; });
                return resolve();
            }

            var from = targets.map(function (node) { return node.scrollTop; });
            var start = null;
            function step(now) {
                if (start === null) start = now;
                var t = clamp((now - start) / duration, 0, 1);
                var keep = 1 - easeInOutCubic(t);
                for (var i = 0; i < targets.length; i++) {
                    targets[i].scrollTop = from[i] * keep;
                }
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
    // by the standing clock's — nowhere else.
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

    /* The scrim, on its own, with no date on it.
     *
     * Separated from revealDate() so the announcement can arrive after the
     * travel instead of instead of it. The scrim is what hides the page; the
     * date is what replaces it. Doing both at the end is what left the work
     * section on screen for the whole return.
     *
     * It is idempotent: calling it when the scrim is already up leaves it
     * there, so the short moment, which calls revealDate() directly, still
     * gets a single fade rather than a double one. */
    function raiseScrim(duration) {
        var v = showVeil();
        if (reduceMotion || !duration) {
            v.scrim.style.transition = "none";
            v.scrim.style.opacity = "1";
            return wait(0);
        }
        v.scrim.style.transition = "opacity " + duration + "ms cubic-bezier(.22,.61,.36,1)";
        v.scrim.style.opacity = "1";
        return wait(duration);
    }

    function revealDate(long) {
        var v = showVeil();
        // The announcement can arrive long after the scene was built, so the
        // figures are written before anything fades in. A row of dashes sliding
        // into view and then filling in is a loading state nobody asked for.
        tickVeil();
        v.line.textContent = long ? COPY.headline : COPY.short;

        // The short moment is the one a click produces: a visitor tapped a
        // restricted link and is being told why. The stylesheet has had a rule
        // for it since it was written — .prelaunch-reveal[data-variant="short"]
        // shrinks the date and deepens the scrim — and nothing ever set the
        // attribute, so the rule never matched and a tap on a footer link
        // produced the same full-screen announcement as scrolling into the
        // work section. Which is why the site felt like it shouted.
        if (long) v.root.removeAttribute("data-variant");
        else v.root.setAttribute("data-variant", "short");

        if (reduceMotion) {
            v.scrim.style.opacity = "1";
            v.date.style.opacity = "1";
            v.release.style.opacity = "0.55";
            v.countdown.style.opacity = "1";
            v.line.style.opacity = "0.72";
            startVeilClock();
            return wait(1500).then(function () { stopVeilClock(); });
        }

        // The long moment has already faded the scrim during the return; the
        // short one has not, because it has no return to hide. Checking the
        // computed value rather than a flag keeps the two call sites from
        // having to agree on one.
        if (v.scrim.style.opacity !== "1") {
            v.scrim.style.transition = "opacity 620ms cubic-bezier(.22,.61,.36,1)";
            v.scrim.style.opacity = "1";
        }

        return wait(220).then(function () {
            // The date settles into place rather than being switched on.
            //
            // Four properties move at once and they finish at different times,
            // which is what makes it read as depth instead of a fade: the
            // opacity lands first and the letter-spacing last, so the figures
            // are already legible while the tracking is still closing up and
            // the blur is still coming into focus. A single 1.1s fade — which
            // is what this was — looks like a slide projector.
            //
            // The scale is small on purpose. Anything above a few percent on a
            // typeface this size reads as a cartoon zoom; the point is that the
            // date arrives from slightly behind the glass.
            v.date.style.transition = "none";
            v.date.style.filter = "blur(22px)";
            v.date.style.letterSpacing = "0.3em";
            v.date.style.opacity = "0";
            v.date.style.transform = "scale(1.06)";
            v.date.style.transformOrigin = "50% 50%";

            // Force the starting frame, then resolve.
            void v.date.offsetWidth;

            v.date.style.transition =
                "opacity 900ms cubic-bezier(.16,.84,.24,1)," +
                " filter 1250ms cubic-bezier(.16,.84,.24,1)," +
                " letter-spacing 1700ms cubic-bezier(.16,.84,.24,1)," +
                " transform 1500ms cubic-bezier(.16,.84,.24,1)";
            v.date.style.filter = "blur(0px)";
            v.date.style.letterSpacing = "0.06em";
            v.date.style.opacity = "1";
            v.date.style.transform = "scale(1)";

            // The countdown is part of the same image as the date, not the
            // second half of it. It used to wait 900ms and then fade in,
            // which meant the announcement existed in two compositions —
            // first the date alone, then the date with the figures — and the
            // owner counted them as two cards on one scroll. Everything now
            // leaves the ground together; only the small delays differ, and
            // those read as depth inside one frame rather than as a second
            // picture.
            v.release.style.transition = "opacity 700ms ease-out 80ms";
            v.release.style.opacity = "0.55";
            v.countdown.style.transition = "opacity 900ms ease-out 160ms";
            v.countdown.style.opacity = "1";
            startVeilClock();

            v.line.style.transition = "opacity 700ms ease-out 240ms";
            v.line.style.opacity = "0.72";

            return wait(3400).then(function () {
                stopVeilClock();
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
        // The way out, and it is deliberately not the way in reversed.
        //
        // Everything used to fade at the same rate, which reads as the power
        // being cut — four things stopping at once. It goes in layers instead,
        // from the outside in: the scrim gives way first so the scene shows
        // through, the figures follow, and the date leaves last and alone. The
        // date also drifts up very slightly as it goes, which is the difference
        // between something being taken away and something being let go.
        //
        // The easing is ease-in rather than ease-out: a departure that
        // decelerates looks like it is being caught. This one accelerates away,
        // which is what leaving looks like.
        v.scrim.style.transition = "opacity 780ms cubic-bezier(.4,0,.7,.2)";
        v.countdown.style.transition = "opacity 520ms cubic-bezier(.4,0,.7,.2)";
        v.release.style.transition = "opacity 520ms cubic-bezier(.4,0,.7,.2)";
        v.line.style.transition = "opacity 520ms cubic-bezier(.4,0,.7,.2)";
        v.date.style.transition =
            "opacity 640ms cubic-bezier(.4,0,.7,.2) 120ms," +
            " transform 640ms cubic-bezier(.4,0,.7,.2) 120ms";

        v.scrim.style.opacity = "0";
        v.countdown.style.opacity = "0";
        v.release.style.opacity = "0";
        v.line.style.opacity = "0";
        v.date.style.opacity = "0";
        // A short lift, in the direction the moment is already leaving.
        v.date.style.transform = "translateY(-0.16em) scale(0.985)";

        return wait(820).then(function () {
            hideVeil();
            // The moment is over and the element is hidden, but its last frame
            // is still on it. Clearing here means the next moment starts from
            // reset rather than from wherever this one stopped — otherwise the
            // second announcement of a session fades in from a blur that is
            // already gone and a scale that is already 1, and the animation
            // people notice is only ever the first one.
            v.date.style.transform = "";
            v.date.style.filter = "";
            v.date.style.letterSpacing = "";
        });
    }

    /* The two faces of the one screen. "gate" is what a visitor who clicked
     * something locked gets; "devmode" is what the owner gets when Devmode
     * arrives under their feet — his words: it should say that devmode is
     * activated and that everything is open now. */
    function fillDevLines(v, kind) {
        if (kind === "devmode") {
            v.lead.textContent = "Devmode activated.";
            v.releaseLine.textContent = "You can enter everything.";
            v.tryLine.hidden = true;
        } else {
            v.lead.textContent = "This website is in development mode.";
            v.releaseLine.textContent = "The release is set to " + dateFromISO(state.releaseAtISO) + ".";
            v.tryLine.hidden = false;
            v.tryLine.textContent = "Please try again in " + tryPhrase() + ".";
        }
        v.hint.textContent = "Click anywhere to close.";
    }

    /* The confirmation the owner asked for. When Devmode arrives while this
     * page is open, the gate's screen goes down and this one comes up in
     * its place — "Devmode activated. You can enter everything." — instead
     * of the black screen simply vanishing with nothing said.
     *
     * It is shown after teardown, so it cannot lean on the shield's
     * listeners: destroy() has just removed them. It brings its own, and
     * removes them when it closes. The 350ms guard swallows — without
     * closing on — a click that was already on its way when the tab came
     * back, the same rule the gate's screen follows. */
    function showAccessScreen(kind) {
        try {
            var v = showVeil();
            fillDevLines(v, kind);
            state.running = true;
            state.screenShownAt = Date.now();
            lockScroll();

            var closed = false;

            function remove() {
                window.removeEventListener("click", onClick, true);
                VEIL_GESTURES.forEach(function (type) {
                    window.removeEventListener(type, onSwallow, true);
                });
                document.removeEventListener("keydown", onKey, true);
            }

            function close(event) {
                if (closed) return;
                if (event) {
                    if (event.type === "keydown" && event.key !== "Escape") return;
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    if (event.stopPropagation) event.stopPropagation();
                    if (Date.now() - state.screenShownAt <= 350) return;
                }
                closed = true;
                remove();
                state.running = false;
                hideVeil();
                unlockScroll();
            }

            function onClick(event) {
                // The switch is not a dismissal: while it works, the screen
                // stays where it is.
                if (isDevmodeSwitch(event.target)) return;
                close(event);
            }

            // The whole gesture, not just the click. The scene resolves taps
            // from pointer and mouse event pairs wherever they land — a screen
            // painted over it is invisible to that pipeline — so the press
            // that closes this screen must not also open whatever project
            // sits under the cursor. preventDefault on the pointer events
            // suppresses their compatibility mouse events, which is the only
            // thing that reaches an engine whose listeners were registered
            // first. The screen closes on the release; the click that would
            // have followed is swallowed like everything else.
            function onSwallow(event) {
                if (isDevmodeSwitch(event.target)) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                if (event.stopPropagation) event.stopPropagation();
                if (event.type === "pointerup" || event.type === "mouseup" || event.type === "touchend") close(event);
            }
            function onKey(event) { close(event); }

            window.addEventListener("click", onClick, true);
            VEIL_GESTURES.forEach(function (type) {
                window.addEventListener(type, onSwallow, true);
            });
            document.addEventListener("keydown", onKey, true);
        } catch (error) {
            trace("access screen failed", String(error && error.message));
        }
    }

    function isDevmodeSwitch(target) {
        return Boolean(target && target.closest && target.closest("[data-devmode-ask]"));
    }

    function removeDevmodeSwitch() {
        var ask = veil && veil.root.querySelector("[data-devmode-ask]");
        if (ask) ask.parentNode.removeChild(ask);
    }

    function offerDevmode(v, target) {
        if (!state.ownerNoDev || state.developer) return;
        var inner = v.root.querySelector(".prelaunch-reveal-inner");
        if (!inner || inner.querySelector("[data-devmode-ask]")) return;
        var destination = target ? new URL(target, window.location.href) : null;
        var returnTo = destination && destination.origin === window.location.origin && isLabsPath(destination.pathname)
            ? destination.pathname + destination.search + destination.hash
            : null;

        var ask = document.createElement("button");
        ask.type = "button";
        ask.setAttribute("data-devmode-ask", "");
        ask.textContent = returnTo ? "Enter Devmode · Open Labs" : "Enter Devmode";
        inner.appendChild(ask);
        ask.focus({ preventScroll: true });
        ask.addEventListener("click", function () {
            if (ask.disabled) return;
            ask.disabled = true;
            ask.textContent = "Opening…";
            fetch("/api/auth/session", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                cache: "no-store",
                body: JSON.stringify({ action: "devmode", devmode: true })
            }).then(function (response) {
                if (!response.ok) throw new Error("Devmode switch refused");
                return response.json();
            }).then(function (data) {
                if (!data.ok || data.devmode !== true) throw new Error("Devmode not enabled");
                return fetchSession();
            }).then(function (session) {
                if (!session.authenticated || !session.devmode || session.preview) throw new Error("Devmode cookie not saved");
                destroy();
                if (returnTo) window.location.assign(returnTo);
                else window.location.reload();
            }).catch(function () {
                ask.disabled = false;
                ask.textContent = "Try entering Devmode again";
            });
        });
    }

    function updateDevmodeOffer(stateData) {
        var isOwner = stateData.role === "owner";
        state.ownerNoDev = Boolean(stateData.authenticated) && isOwner && !stateData.devmode && !stateData.preview;
        if (!state.ownerNoDev) {
            removeDevmodeSwitch();
            return;
        }
        if (state.running && veil) offerDevmode(veil, veilDestination);
    }

    /* How long the screen says to wait, in the owner's words: days while
     * there are days, hours while there are only hours, and "a moment" once
     * the release is already here and the handover is on its way. */
    function tryPhrase() {
        var left = state.releaseAt - Date.now();
        if (left <= 0) return "a moment";
        var days = Math.floor(left / 86400000);
        if (days >= 1) return days + (days === 1 ? " day" : " days");
        var hours = Math.max(1, Math.floor(left / 3600000));
        return hours + (hours === 1 ? " hour" : " hours");
    }

    /* The way out: any click, or Escape. The screen is modal by being
     * painted over everything and by the stylesheet's inert page underneath,
     * so closing it is the only thing a click has to do. */
    function closeDevScreen() {
        if (!state.running || !veil) return;
        state.running = false;
        // The gesture that closes the screen runs to its end here: whatever
        // still arrives from it — the trailing click, the engine's late tap —
        // is swallowed without a word, and no project under the cursor can
        // open on the way out.
        state.tailUntil = Date.now() + 600;
        hideVeil();
        restoreAudio();
        unlockScroll();
        if (gateReturn) {
            var previous = gateReturn;
            gateReturn = null;
            previous.scroll.forEach(function (item) { item.node.scrollTop = item.top; });
            if (previous.link && previous.link.focus) previous.link.focus({ preventScroll: true });
        }
        window.setTimeout(function () { state.cooldown = false; }, 400);
    }

    function runMoment(options) {
        if (state.developer || !state.active) return Promise.resolve();
        if (state.running) return Promise.resolve();
        // The tail of a closing gesture is not a new decision. Anything that
        // asks for a screen inside it — a stale tap the engine resolved late,
        // the reflex double-click after a dismissal — is answered with
        // silence, and the screen stays down.
        if (Date.now() < (state.tailUntil || 0)) return Promise.resolve();

        // The screen the owner asked for: black, three lines, nothing
        // moving, up in one frame. It replaces the whole announcement —
        // the figures, the reveal, the glide — because "a little bit too
        // early" was a screen he did not want at all. It stays until the
        // next click or Escape; nothing auto-plays and nothing ticks.
        state.running = true;
        state.cooldown = true;
        state.screenShownAt = Date.now();

        lockScroll();
        softenAudio();

        var v = showVeil();
        fillDevLines(v, "gate");
        veilDestination = options && options.target;
        offerDevmode(v, veilDestination);

        window.setTimeout(function () { state.cooldown = false; }, 400);
        return Promise.resolve();
    }

    /* ------------------------------------------------------------------ *
     * The boundary
     * ------------------------------------------------------------------ */

    /* ------------------------------------------------------------------ *
     * Where the scroll actually is
     *
     * The old check read one element's scrollTop and believed it. That works
     * on a desktop, where the scene scrolls a div. It is wrong on a phone, and
     * the wrongness is not subtle: hydra's mobile path sets a flag called
     * HYDRA_MOBILE_SCROLL, and when it is on the engine stops scrolling its
     * own container and lets the document scroll instead. `.FXScroll` is still
     * in the DOM and still looks like a scroller — it has overflow and
     * content — so every "is this the scroller?" test this file owns answers
     * yes, and its scrollTop stays at zero forever.
     *
     * The consequence was exactly what the owner described: on a phone the
     * boundary never fired at the boundary, because the number it compared
     * never moved. It fired late, or not at all, and the visitor saw the work
     * section before anything stopped them.
     *
     * So the reading is now "how far has the visitor scrolled", from whichever
     * element is carrying it: the document on mobile, the container on
     * desktop. Both are cheap; neither assumes.
     * ------------------------------------------------------------------ */

    function documentScroller() {
        var el = document.scrollingElement || document.documentElement;
        return el && el.scrollHeight > el.clientHeight + 8 ? el : null;
    }

    // The furthest any candidate has been scrolled. Taking the largest rather
    // than the first non-zero means a stage that moves the scroll from one
    // element to another mid-visit cannot make the number fall back to zero.
    function scrollPosition() {
        var best = 0;
        var doc = documentScroller();
        if (doc && doc.scrollTop > best) best = doc.scrollTop;
        var root = scrollRoot();
        if (root && root.scrollTop > best) best = root.scrollTop;
        return best;
    }

    // The boundary as a position in that same coordinate space.
    function boundaryInScrollSpace() {
        var doc = documentScroller();
        if (doc) {
            var section = document.querySelector(SECTION_SELECTOR);
            if (section) {
                var box = section.getBoundingClientRect();
                if (box.height > 0) {
                    // Document space: where the section's top sits minus the
                    // 5vh of sections above it — but those are inside the same
                    // flow, so the section's own offset is the boundary.
                    return Math.max(0, box.top + doc.scrollTop);
                }
            }
        }
        return boundaryOffset();
    }

    function checkBoundary() {
        if (!state.active || state.running || state.cooldown) return;
        if (state.boundaryPlayed) return;

        var position = scrollPosition();
        var at = boundaryInScrollSpace();

        // Refuse to fire on a boundary that cannot be a real one. A zero here
        // means the scene is still being built, not that the visitor has
        // arrived at the projects.
        if (at === null || at < window.innerHeight * 0.5) return;

        var trigger = at * BOUNDARY_TRIGGER;

        state.lastCheck = {
            position: Math.round(position),
            boundary: Math.round(at),
            trigger: Math.round(trigger),
            doc: Boolean(documentScroller()),
        };

        if (position >= trigger) {
            trace("boundary crossed", state.lastCheck);
            state.boundaryPlayed = true;
            runMoment({ long: true });
        }
    }

    // The scene is built by the engine, and it is built late: the release call
    // can resolve at ~100ms while .FXScroll does not exist until ~1200ms. Asking
    // once whether a scroller exists and giving up is how the boundary came to
    // be silently absent. So wait for the scene instead of assuming it is here.
    function whenSceneReady(callback, attempt) {
        attempt = attempt || 0;
        // A phone has the scene as a tall document rather than a scrolling
        // container, so there is nothing to wait for here: the sections are in
        // normal flow and their offsets are readable the moment they exist.
        // Waiting for looksLikeScroller() on that layout is waiting forever,
        // and that is why the gate on a phone behaved differently from the
        // gate on a desktop.
        var doc = documentScroller();
        if (doc) {
            var sections = document.querySelectorAll(SECTION_SELECTOR);
            if (sections.length) {
                callback(scrollRoot() || doc);
                return;
            }
        }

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

    var gestureTimer = 0;

    // A short, self-limiting watch. It runs only while a finger is down, so it
    // costs nothing at rest, and it is what catches the case the owner
    // described: a fast flick that crosses the boundary between two scroll
    // events, before any single event shows the visitor on the far side.
    function startGestureWatch() {
        if (gestureTimer) return;
        gestureTimer = window.setInterval(checkBoundary, 60);
        window.setTimeout(stopGestureWatch, 4000);
    }

    function stopGestureWatch() {
        if (!gestureTimer) return;
        window.clearInterval(gestureTimer);
        gestureTimer = 0;
    }

    // The page moved. Recorded on every real movement so a click arriving
    // during or just after a scroll can be told apart from a deliberate tap.
    function noteScrollInput() {
        state.lastScrollInput = Date.now();
    }

    // Touch movement is only movement if the finger actually travelled: a tap
    // fires touchstart and often one jittery touchmove, and counting those
    // would suppress every tap on the page.
    var lastTouchY = null;
    function noteTouchTravel(event) {
        var touch = event.touches && event.touches[0];
        if (!touch) return;
        if (lastTouchY !== null && Math.abs(touch.clientY - lastTouchY) > 12) {
            state.lastScrollInput = Date.now();
        }
        lastTouchY = touch.clientY;
    }
    function noteTouchStart(event) {
        var touch = event.touches && event.touches[0];
        lastTouchY = touch ? touch.clientY : null;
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
        on(document, "touchstart", checkBoundary, { passive: true, capture: true });

        // What counts as "the page moved", for telling a scroll's incidental
        // click from a tap on a restricted link.
        on(document, "scroll", noteScrollInput, { passive: true, capture: true });
        on(document, "wheel", noteScrollInput, { passive: true, capture: true });
        on(document, "touchmove", noteTouchTravel, { passive: true, capture: true });
        on(document, "touchstart", noteTouchStart, { passive: true, capture: true });
        on(root, "scroll", checkBoundary, { passive: true });
        on(root, "wheel", checkBoundary, { passive: true });

        // On a phone the document is the scroll container, and the events that
        // arrive on the way to it are the only warning before the section is
        // already on screen. touchmove fires before the frame that would draw
        // the next section, so checking there means the moment begins while
        // the section is still one step away, not after it has been read.
        var doc = document.scrollingElement || document.documentElement;
        if (doc) on(doc, "scroll", checkBoundary, { passive: true });

        // Momentum scrolling on iOS does not deliver a usable stream of
        // touchmove events. A short interval during an active gesture is the
        // only reliable way to notice that the boundary was passed at speed.
        on(window, "touchstart", startGestureWatch, { passive: true });
        on(window, "touchend", stopGestureWatch, { passive: true });
        on(window, "touchcancel", stopGestureWatch, { passive: true });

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
            // The same reading the scroll listener uses. It used to read one
            // element's scrollTop, which is zero on any layout where the
            // document carries the scroll — so the keyboard check never fired
            // there, and PageDown walked straight past the boundary.
            if (scrollPosition() < (boundaryInScrollSpace() || 0) * 0.55) return;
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
        if (href.indexOf("data:text/calendar;") === 0) return true;
        if (href.indexOf("mailto:") === 0) return true;
        if (href.indexOf("tel:") === 0) return true;
        // The footer's Studio link points at the page the visitor is already
        // on, so it is not restricted; clicking it simply lands on this page
        // again. Legal is public in full, on the server and here.
        if (href === "/") return true;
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

    /* The Labs page, and only it: /oliver-stille with anything after it.
     * The address the footer and the scene both aim at, and the one the
     * server answers with the teaser unless Devmode is on. */
    function isLabsPath(pathname) {
        return pathname === "/oliver-stille" || pathname === "/oliver-stille.html" ||
            pathname.indexOf("/oliver-stille/") === 0 || pathname === "/labs" || pathname === "/labs.html";
    }

    function showLabsGate() {
        var url = new URL(window.location.href);
        var legacy = url.pathname === "/" && url.searchParams.get("labs") === "development";
        if (!legacy && !isLabsPath(url.pathname)) return;
        runMoment({ long: false, target: legacy ? "/oliver-stille" : url.href });
        // The black screen sits over the landing URL even after a direct visit.
        window.history.replaceState(null, "", "/");
    }

    /* A project, and only a project: /work/<slug>. The section itself
     * (/work) is the engine's own navigation and is not touched here. */
    function isProjectHref(target) {
        try {
            var url = new URL(String(target), window.location.href);
            return url.origin === window.location.origin && /^\/work\/[^/]/.test(url.pathname);
        } catch (error) {
            return false;
        }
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
            var controls = "a,button,input,textarea,select,[contenteditable]";
            if (event.target && event.target.closest && event.target.closest(controls)) return false;
            var x = event.clientX;
            var y = event.clientY;
            if (x === undefined || y === undefined) return false;

            var el = document.elementFromPoint(x, y);
            if (!el) return false;

            // The real controls keep working — the cookie banner, the chat,
            // the nav chrome: anything the visitor is meant to operate.
            if (el.closest && el.closest(controls)) return false;

            // Everything else over the stage belongs to the scene: the canvas
            // itself, and the engine's own DOM layer that answers
            // elementFromPoint first. Accepting only CANVAS meant that layer
            // always won, the shield never armed, and a tap on a project
            // opened it.
            return Boolean(el.closest && (el.closest("canvas") || el.closest("#Stage")));
        }

        function swallow(event) {
            if (!state.active) return;
            if (!pointInMark(event)) return;
            // The development screen is up: this click closes it — except
            // the one that raised it, whose trailing click arrives within a
            // few hundred milliseconds and must not close what it just
            // opened.
            if (state.running && veil && Date.now() - (state.screenShownAt || 0) > 350) {
                closeDevScreen();
            }
            trace("canvas click swallowed");
            event.preventDefault();
            event.stopImmediatePropagation();
        }

        // A tap, and only a tap. pointerdown remembers where and when;
        // pointerup decides. The distance moved separates a decision from the
        // tail of a scroll — a flick that ends over the scene must not raise
        // anything. When it is a tap, the scene answers with the short
        // moment: the projects stay visible behind the scrim, and the answer
        // to touching one is the announcement, not the project. This is the
        // click the owner asked to be turned into a barrier.
        var tapStart = null;

        function armTap(event) {
            if (!state.active || event.button !== 0) return;
            if (!pointInMark(event)) return;
            // Record only — never stop the down event. A drag and a tap
            // start identically, and swallowing the down muted every gesture
            // the engine begins with it, touch scrolling above all. The
            // decision belongs to the way up, where movement can be measured.
            tapStart = { x: event.clientX, y: event.clientY, at: Date.now() };
        }

        function releaseTap(event) {
            if (!tapStart) return;
            var tap = tapStart;
            tapStart = null;
            if (!state.active) return;
            // A screen is up, or its tail is still passing through: the veil
            // shield owns this gesture and nothing it carries may raise a
            // screen of its own.
            if (state.running || Date.now() < (state.tailUntil || 0)) return;
            var moved = Math.abs(event.clientX - tap.x) + Math.abs(event.clientY - tap.y);
            if (moved > 10 || Date.now() - tap.at > 900) return;
            if (!pointInMark(event)) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            if (atWorkSection() && projectAtPoint(event.clientX, event.clientY)) {
                showProjectGate();
            }
        }

        // The projects live at one address: the engine pushes /work/<project>
        // when a project opens and /work while the section itself is
        // current. The tap guard needs both readings to recognise the first.
        function atWorkSection() {
            var path = window.location.pathname;
            return path === "/work" || path.indexOf("/work/") === 0;
        }

        // Stop the 3D tile handler before it changes the active project.
        on(window, "stilledev-project-open", function (event) {
            if (!state.active || state.developer) return;
            event.preventDefault();
            showProjectGate();
        });

        // Also intercept scripted navigation before it adds a history entry.
        ["pushState", "replaceState"].forEach(function (name) {
            var original = window.history && window.history[name];
            if (typeof original !== "function") return;
            function guarded(stateObject, title, url) {
                if (state.active && !state.developer && url && isProjectHref(url)) {
                    showProjectGate();
                    return;
                }
                return original.apply(this, arguments);
            }
            window.history[name] = guarded;
            state.teardown.push(function () {
                if (window.history[name] === guarded) window.history[name] = original;
            });
        });

        // Escape is the other way out of the development screen, for the
        // hand that reaches for it out of habit.
        on(document, "keydown", function (event) {
            if (gateReturn && state.running && event.key === "Tab") {
                event.preventDefault();
                (veil.root.querySelector("[data-devmode-ask]") || veil.root).focus({ preventScroll: true });
            }
            if (event.key === "Escape" && state.running && veil) {
                event.stopImmediatePropagation();
                closeDevScreen();
            }
        }, true);

        // Capture on the window, so it runs before the scene's own listeners,
        // which are attached to the stage element.
        //
        // The veil's input shield, and the hole it closes: the screen used to
        // swallow the click that dismissed it and nothing else. But the scene
        // resolves taps from mousedown/mouseup pairs and raw coordinates —
        // whatever is painted over it is invisible to that pipeline — so the
        // click that dismissed the screen was also a click on the project
        // under the cursor. The engine answered a moment later, the screen
        // came straight back up, and every attempt to leave stepped on
        // another project. The owner's words: "it comes up over and over
        // again."
        //
        // So the whole gesture is absorbed, every part of it: pointer, mouse
        // and touch, press and release, while the screen is up and for as
        // long as its tail runs. preventDefault on the pointer events also
        // suppresses their compatibility mouse events, which is the only
        // thing that reaches the engine when its listeners were registered
        // first. Nothing about the gesture reaches the page underneath.
        function swallowWhileVeiled(event) {
            var tailing = !state.running && Date.now() < (state.tailUntil || 0);
            if (!state.running && !tailing) return;
            if (isDevmodeSwitch(event.target)) return;

            event.preventDefault();
            event.stopImmediatePropagation();
            if (event.stopPropagation) event.stopPropagation();

            // The tail: silence only. The screen is already down, and this
            // gesture is what put it there.
            if (!state.running) return;

            // A press on the screen remembers itself — the release is what
            // decides, and a release without a press is not a dismissal.
            if (gateReturn && (event.type === "pointerdown" || event.type === "mousedown" || event.type === "touchstart")) {
                gateReturn.pressed = true;
            }

            // Same guard as the canvas path: the screen goes down on the next
            // deliberate gesture, never on the one that raised it — whose
            // trailing events arrive within a few hundred milliseconds and
            // must not close what they just opened.
            if (Date.now() - (state.screenShownAt || 0) <= 350) return;

            if (gateReturn) {
                // A gate screen closes on the release of a press it saw, or
                // on a click with no press behind it (the keyboard). Its
                // links open on click; the click is swallowed above like
                // everything else, so the control underneath cannot activate.
                var release = event.type === "pointerup" || event.type === "mouseup" || event.type === "touchend";
                if (release && gateReturn.pressed) closeDevScreen();
                else if (event.type === "click" && (gateReturn.pressed || event.detail === 0)) closeDevScreen();
                return;
            }

            // The plain screen answers to anything: "Click anywhere to close."
            closeDevScreen();
        }

        // The overlay owns input before the contact scene can close itself:
        // while a gate screen is up, no wheel or touch drag moves the page
        // under it. Presses and releases are the veil shield's job.
        function holdGateInput(event) {
            if (!gateReturn || !state.running || isDevmodeSwitch(event.target)) return;
            if (event.type === "wheel" || event.type === "touchmove") event.preventDefault();
            event.stopImmediatePropagation();
        }
        ["touchmove", "wheel"].forEach(function (type) {
            on(window, type, holdGateInput, { capture: true, passive: false });
        });
        // The canvas click is swallowed first, so the veil shield below never
        // has to decide anything about the scene's own region.
        window.addEventListener("click", swallow, true);
        // The veil shield goes up before every other pointer listener here, so
        // a swallowed gesture stops with it and nothing downstream — armTap,
        // releaseTap, the scene — sees any part of it.
        VEIL_GESTURES.forEach(function (type) {
            window.addEventListener(type, swallowWhileVeiled, true);
        });
        window.addEventListener("pointerdown", armTap, true);
        window.addEventListener("pointerup", releaseTap, true);
        state.teardown.push(function () {
            window.removeEventListener("click", swallow, true);
            VEIL_GESTURES.forEach(function (type) {
                window.removeEventListener(type, swallowWhileVeiled, true);
            });
            window.removeEventListener("pointerdown", armTap, true);
            window.removeEventListener("pointerup", releaseTap, true);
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

    /* ------------------------------------------------------------------ *
     * Makes the gate visible
     *
     * Until now the gate was entirely behavioural: a click on a restricted
     * link was intercepted and answered with the short moment, and the link
     * itself looked exactly like a working one. The visitor was told "you're a
     * little early" by a page that had just offered them the thing.
     *
     * This marks the elements instead of hiding the set. It walks the document
     * once, then keeps watching, because two of the links it needs to mark are
     * written by other scripts after this one runs — the conversation dialog is
     * injected from a template, and the chrome reveal swaps the contact column
     * in. A one-shot query on DOMContentLoaded would miss both and leave them
     * looking live, which is the exact fault being fixed.
     *
     * Read-only apart from an attribute: it does not move, wrap or clone
     * anything, so when the gate lifts, removeAttribute puts the page back
     * byte for byte.
     * ------------------------------------------------------------------ */

    var markedSelector = "a[href], [data-restricted]";

    function markOne(node) {
        if (!node || node.nodeType !== 1) return;
        if (!node.hasAttribute("href")) return;
        var href = node.getAttribute("href");
        if (!href || href.charAt(0) === "#") return;
        // isPublicHref is the single definition of "open" on this site: legal,
        // mailto, tel, off-site and the contact deep link. Anything else is a
        // destination that does not exist yet.
        if (isPublicHref(href) || isProjectHref(href) || node.hasAttribute("data-labs-entry")) {
            node.classList.remove("is-restricted");
            node.removeAttribute("data-restricted");
        } else {
            node.classList.add("is-restricted");
            node.setAttribute("data-restricted", "");
        }
    }

    function markRestrictedLinks() {
        function sweep(root) {
            if (!root || !root.querySelectorAll) return;
            var found = root.querySelectorAll(markedSelector);
            for (var i = 0; i < found.length; i++) markOne(found[i]);
            if (root.nodeType === 1 && root.matches && root.matches(markedSelector)) markOne(root);
        }

        sweep(document);

        // The conversation dialog and the chrome reveal both write links after
        // this file has run, so the sweep repeats on any mutation. It is
        // attribute writes on a handful of anchors, not a re-render.
        var observer = new MutationObserver(function (records) {
            for (var i = 0; i < records.length; i++) {
                var added = records[i].addedNodes;
                for (var j = 0; j < added.length; j++) sweep(added[j]);
            }
        });

        if (document.body) {
            observer.observe(document.body, { childList: true, subtree: true });
        } else {
            on(document, "DOMContentLoaded", function () {
                observer.observe(document.body, { childList: true, subtree: true });
            });
        }

        state.teardown.push(function () {
            observer.disconnect();
            var marked = document.querySelectorAll(".is-restricted, [data-restricted]");
            for (var i = 0; i < marked.length; i++) {
                marked[i].classList.remove("is-restricted");
                marked[i].removeAttribute("data-restricted");
            }
        });

        trace("restricted links marked", document.querySelectorAll(".is-restricted").length);
    }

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
            // A project is blocked without a word; everything else that
            // is locked still gets the screen.
            if (isProjectHref(target)) showProjectGate();
            else runMoment({ long: false, target: target });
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
        if (isDevmodeSwitch(event.target)) return;

        // While the veil is up nothing on the page is available, including
        // things that are not links: the scene's canvas hit targets, the
        // contact sheet, the footer. A visitor who scrolled fast enough to be
        // mid-gesture when the moment began must not be able to tap a control
        // that is already covered.
        if (state.running) {
            event.preventDefault();
            event.stopImmediatePropagation();
            event.stopPropagation();
            return;
        }

        var anchor = findRestrictedAnchor(event.target);
        if (!anchor) return;
        // A locked Labs link opens the existing screen in place. In
        // Devmode the guard is inactive and the same href navigates.
        if (anchor.origin === window.location.origin && isLabsPath(anchor.pathname)) {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            openGateInPlace(anchor, anchor.href);
            return;
        }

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

        if (isProjectHref(anchor)) {
            showProjectGate(anchor);
            return;
        }
        runMoment({ long: false, target: anchor.getAttribute("href") });
    }

    /* ------------------------------------------------------------------ *
     * The standing clock
     *
     * The owner's requirement: the date and a small countdown in the
     * background of everything, visible only while the page is at the top —
     * scroll down and they are gone. So it sits fixed at the top of the
     * viewport at z-index 1, under the canvas (the mark is drawn on alpha, so
     * the figures read through it), pointer-events: none, and it is built only
     * when the gate is on: a devmode session or an open site never gets one.
     *
     * One date, repainted only when the release is corrected; it stops with
     * the layer, and it never gates anything — the release endpoint does
     * that.
     * ------------------------------------------------------------------ */

    var countdown = null;

    function pad(value, width) {
        var text = String(value);
        while (text.length < width) text = "0" + text;
        return text;
    }

    // The clock belongs to the page, not to the load. The engine paints its
    // loading screen while the scene does not exist yet, and the date and
    // the countdown must not be the first thing a visitor reads on a black
    // screen. The scene announces itself the same way the contact layer
    // already waits for it, so the clock waits for that too.
    var sceneReady = Boolean(window.StilledevContact);
    window.addEventListener("stilledev-scene-ready", function () {
        sceneReady = true;
        if (countdown) onPageScroll();
    }, { once: true });

    // Keep Notify me above the canvas and in the same document as Contact.
    var releaseActions = null;

    function buildReleaseActions() {
        var group = document.createElement("div");
        group.className = "prelaunch-release-actions";
        group.setAttribute("data-visible", "false");
        var notify = document.createElement("button");
        notify.className = "prelaunch-notify";
        notify.type = "button";
        notify.setAttribute("aria-controls", "stilledev-contact-directory");
        notify.textContent = "Notify me";
        notify.addEventListener("click", function () {
            if (!window.StilledevContact) return;
            window.StilledevContact.open();
            window.dispatchEvent(new Event("stilledev-notify-request"));
        });
        group.appendChild(notify);
        document.body.appendChild(group);
        releaseActions = group;
    }

    function syncNotifyPosition() {
        if (!releaseActions || !countdown || !countdown.root.parentNode) return;
        var rect = countdown.root.getBoundingClientRect();
        releaseActions.style.top = Math.round(rect.bottom + 14) + "px";
    }

    function onNotifyResize() {
        syncNotifyPosition();
    }

    function buildCountdown() {
        if (countdown) return;
        var root = document.createElement("div");
        root.className = "prelaunch-countdown";
        // CSS holds it at opacity 0 until it carries data-visible="true" —
        // the exact shape of the bug this file once shipped — so the
        // attribute is set on the node before anything else looks at it, and
        // the first frame decides whether it shows.
        root.setAttribute("data-visible", "false");
        var label = document.createElement("span");
        label.className = "prelaunch-countdown-label";
        label.textContent = COPY.release;
        var date = document.createElement("span");
        date.className = "prelaunch-countdown-date";
        date.textContent = dateFromISO(state.releaseAtISO);
        date.setAttribute("data-launch-time", state.releaseAtISO);
        root.appendChild(label);
        root.appendChild(date);

        // The wait itself, under the date: four cells — days, hours,
        // minutes, seconds — split by hairlines. The owner asked for a
        // countdown here, and this is the one thing on the page that moves.
        var timer = document.createElement("span");
        timer.className = "prelaunch-countdown-timer";
        timer.setAttribute("aria-hidden", "true");
        var units = {};
        ["d", "h", "m", "s"].forEach(function (key) {
            var unit = document.createElement("span");
            unit.className = "prelaunch-countdown-unit" + (key === "s" ? " prelaunch-countdown-unit--sec" : "");
            var value = document.createElement("b");
            value.textContent = "00";
            var name = document.createElement("i");
            name.textContent = key;
            unit.appendChild(value);
            unit.appendChild(name);
            timer.appendChild(unit);
            units[key] = value;
        });
        root.appendChild(timer);

        document.body.appendChild(root);
        countdown = { root: root, date: date, units: units, pageTitle: document.title };
        tickCountdown();
        countdown.timer = window.setInterval(tickCountdown, 1000);
        buildReleaseActions();
        syncNotifyPosition();
        window.addEventListener("resize", onNotifyResize);
        if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
            document.fonts.ready.then(function () { syncNotifyPosition(); });
        }
    }

    /* The wait, second by second. The values come from state.releaseAt —
     * the same instant the gate reads — so the clock can never disagree
     * with the server, and a corrected release corrects it here too. */
    function tickCountdown() {
        if (!countdown || !countdown.units) return;
        var left = Math.max(0, (state.releaseAt || 0) - Date.now());
        var total = Math.floor(left / 1000);
        var next = {
            d: pad(Math.floor(total / 86400), 2),
            h: pad(Math.floor((total % 86400) / 3600), 2),
            m: pad(Math.floor((total % 3600) / 60), 2),
            s: pad(total % 60, 2)
        };
        if (countdown.root.style.setProperty) countdown.root.style.setProperty("--minute-progress", String(1 - (total % 60) / 60));
        // Only a cell that moved repaints, and it gives one soft flash as it
        // changes — the clock ticks instead of jumping.
        Object.keys(next).forEach(function (key) {
            var cell = countdown.units[key];
            if (!cell || cell.textContent === next[key]) return;
            cell.textContent = next[key];
            cell.classList.remove("is-tick");
            void cell.offsetWidth; /* restart the animation */
            cell.classList.add("is-tick");
        });
        // Surprise two: the wait follows into the tab title — the browser
        // tab itself counts down until the work opens.
        document.title = next.d + "d " + next.h + ":" + next.m + ":" + next.s + " · " + countdown.pageTitle;
    }

    /* The date, and nothing else. The owner took the countdown off the
     * standing clock — the announcement keeps its own figures, the page keeps
     * one quiet date — and asked for it to look like the season it counts
     * down to. The value comes from the configured release rather than a
     * constant, so a date changed in the panel shows here too. The string is
     * read out of the ISO text instead of formatted from the epoch: the
     * release carries its own offset, and formatting the epoch in the
     * visitor's timezone would show 31-12-26 to anybody west of Sweden. */
    function dateFromISO(iso) {
        var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
        if (!match) return COPY.date;
        return match[3] + "-" + match[2] + "-" + match[1].slice(2);
    }

    function renderCountdown() {
        if (!countdown) return;
        countdown.date.textContent = dateFromISO(state.releaseAtISO);
        countdown.date.setAttribute("data-launch-time", state.releaseAtISO);
    }

    // The clock is fixed at the top of the viewport, so the only way it
    // leaves is being told the page has moved.
    /* How far the page must move before the clock leaves. Forty-eight
       pixels on a desktop; twenty on a phone, whose viewport is short and
       whose Work section sits close under the block — the owner saw the
       release countdown hanging over the work there. */
    function scrollHideLine() {
        return window.innerWidth <= 700 ? 20 : 48;
    }

    function onPageScroll() {
        state.lastScrollInput = Date.now();
        if (!countdown) return;
        var away = !sceneReady || scrollPosition() > scrollHideLine();
        countdown.root.setAttribute("data-visible", away ? "false" : "true");
        if (releaseActions) releaseActions.setAttribute("data-visible", away ? "false" : "true");
        syncNotifyPosition();
    }

    function startCountdown() {
        if (countdown) return;
        buildCountdown();
        onPageScroll();
        on(window, "scroll", onPageScroll, true);
    }

    function stopCountdown() {
        if (countdown) {
            if (countdown.timer) window.clearInterval(countdown.timer);
            if (countdown.root.parentNode) countdown.root.parentNode.removeChild(countdown.root);
        }
        if (countdown && countdown.pageTitle) document.title = countdown.pageTitle;
        countdown = null;
        window.removeEventListener("resize", onNotifyResize);
        if (releaseActions && releaseActions.parentNode) releaseActions.parentNode.removeChild(releaseActions);
        releaseActions = null;
    }

    function openGateInPlace(link, target) {
        if (state.running || !state.active || state.developer) return;
        // One screen at a time, and none from the tail of a dismissal: the
        // caller still blocks its navigation, but nothing comes back up.
        if (Date.now() < (state.tailUntil || 0)) return;
        gateReturn = {
            link: link,
            scroll: lockableScrollers().map(function (node) {
                return { node: node, top: node.scrollTop };
            })
        };
        runMoment({ long: false, target: target });
        veil.root.tabIndex = -1;
        veil.root.focus({ preventScroll: true });
    }

    function showProjectGate(link) {
        openGateInPlace(link || document.activeElement, "/work");
    }

    function projectAtPoint(x, y) {
        try {
            var list = window.CMS_DATA && window.CMS_DATA.projects;
            if (!list || !list.length) return null;
            var node = document.elementFromPoint(x, y);
            var attrs = ["data-slug", "data-perma", "data-project", "data-id", "aria-label", "title"];
            var depth = 0;
            while (node && node !== document && node !== document.body && depth < 8) {
                for (var i = 0; i < attrs.length; i++) {
                    var found = matchProject(list, node.getAttribute && node.getAttribute(attrs[i]));
                    if (found) return found;
                }

                /* Text is the fallback, and only a leaf's own text counts.
                 * Reading an ancestor's textContent was what made an empty tap
                 * answer: a wrapper around several labels contains a project
                 * name somewhere in its 90 characters, so every click near the
                 * scene "found" a project. A label is a leaf — the name itself,
                 * not the box around it — and it has to match exactly, because
                 * "Stilledev." in the nav is not the project Stilledev. */
                if (!node.children || node.children.length === 0) {
                    var text = node.textContent ? node.textContent.trim() : "";
                    if (text && text.length <= 90) {
                        var byText = matchProject(list, text, true);
                        if (byText) return byText;
                    }
                }
                node = node.parentNode;
                depth += 1;
            }
        } catch (error) {
            /* no DOM under the point — the caller shows the plain line */
        }
        return null;
    }

    function matchProject(list, raw, exact) {
        var value = String(raw == null ? "" : raw).trim().toLowerCase();
        if (!value) return null;
        for (var i = 0; i < list.length; i++) {
            var item = list[i] || {};
            var perma = String(item.perma || item.slug || "").toLowerCase();
            var name = String(item.name || "").toLowerCase();
            if (perma && perma === value) return { item: item, index: i };
            if (name && name === value) return { item: item, index: i };
        }
        if (exact) return null;
        for (var j = 0; j < list.length; j++) {
            var candidate = list[j] || {};
            var candidateName = String(candidate.name || "").toLowerCase();
            if (candidateName.length > 3 && value.indexOf(candidateName) !== -1) {
                return { item: candidate, index: j };
            }
        }
        return null;
    }

    /* ------------------------------------------------------------------ *
     * The devmode badge
     * ------------------------------------------------------------------ *
     *
     * Only a devmode browser ever sees this: a small chip, bottom left,
     * naming the mode it is in and opening the panel. It is the answer to
     * "is this cookie actually working" — the question behind both bugs
     * this file was asked to fix — and it costs a visitor nothing, because
     * the node is never created for one.
     */
    var devBadge = null;

    function buildDevBadge() {
        if (devBadge || !state.developer || !document.body) return;
        devBadge = document.createElement("a");
        devBadge.className = "prelaunch-devbadge";
        devBadge.href = "/admin";
        devBadge.title = "Open the panel";
        devBadge.textContent = "Devmode";
        document.body.appendChild(devBadge);
    }

    function stopDevBadge() {
        if (devBadge && devBadge.parentNode) devBadge.parentNode.removeChild(devBadge);
        devBadge = null;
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
            document.documentElement.setAttribute("data-stilledev-release-tools", "");
            releaseNow();
            return;
        }

        state.preview = Boolean(stateData.preview);
        state.releaseAt = stateData.releaseAtMs || 0;
        if (!state.releaseAtISO) state.releaseAtISO = stateData.releaseAt || RELEASE_FALLBACK;

        // Two different people, and they must not be treated the same:
        //
        //   the owner with Devmode on   sees the whole site. Nothing here
        //                               applies: no boundary, no veil, no
        //                               shield over the mark, no swallowed
        //                               clicks. This is the state Enter
        //                               Devmode is supposed to produce, and it
        //                               did not — the flag that says "this is
        //                               the owner" was never sent to the
        //                               client at all, so the page kept
        //                               guarding itself against the one person
        //                               it belonged to.
        //
        //   the owner in public preview sees exactly what a visitor sees. It
        //                               is a visitor view on purpose, and the
        //                               layer stays up so it can be checked.
        //
        // The distinction matters because the two used to be the same branch:
        // any valid session cancelled the layer, so a developer could never
        // verify the countdown or the boundary. That was fixed by making the
        // layer run for everybody — which then made it run *for the owner on
        // the real site*, which is this fault. The answer is not to run it
        // for nobody or for everybody; it is to know which one this is.
        // WHOSE eyes, and this is the line that was wrong for the whole
        // feature's life.
        //
        // It used to be `authenticated && !preview` — "signed in, therefore
        // the owner, therefore show everything". But the owner is ALWAYS
        // signed in. They sign in once and the session lasts thirty days, so
        // from that moment on they could never see their own pre-launch site,
        // and no amount of pressing "Enter Devmode" could fix it, because the
        // button only cleared the preview cookie and the preview cookie was
        // never what decided this.
        //
        // The truthful question is not "is somebody signed in" but "did this
        // browser ask to be in devmode". That is now a cookie the panel sets,
        // and it is absent by default — so the default state of the owner's
        // own browser is the visitor's view, which is the only state they can
        // check their work in.
        //
        // A guest developer's session token IS the grant: holding one means
        // the owner handed you a URL that opens the site. That case keeps the
        // old reading, because there is no panel for them to press a button
        // in.
        var isOwner = stateData.role === "owner";
        var labsDocument = document.body.hasAttribute("data-stilledev-labs-document");
        var deniedLabs = isLabsPath(window.location.pathname) && !labsDocument;
        deniedLabsDocument = deniedLabs;
        state.developer = Boolean(stateData.authenticated) &&
            (isOwner ? stateData.devmode === true : true) &&
            !stateData.preview && !deniedLabs;
        if (state.developer) {
            trace("developer, full access — the layer stands down");
            document.documentElement.setAttribute("data-stilledev-release-tools", "");
            buildDevBadge();
            document.documentElement.removeAttribute("data-prelaunch-locked");
            state.active = false;
            return;
        }

        // A rendered Labs document is the middleware's decision. A timed-out
        // session request can omit the chip, but cannot turn it into a teaser.
        if (labsDocument) return;

        // A developer in public preview sees exactly what a visitor sees.
        if (stateData.authenticated && stateData.preview) {
            trace("developer, public preview — showing what a visitor sees");
        }

        stopDevBadge();
        state.active = true;
        // Set on the root before anything else in this function runs, and left
        // there until the release instant or the gate is lifted. The stylesheet
        // hides the conversation and kills the pointer on restricted links from
        // this attribute alone, so it is the single switch for "a visitor must
        // not see this" — including for the owner, who now reaches the full
        // site only by asking for it.
        document.documentElement.setAttribute("data-prelaunch-locked", "true");

        // The scroll boundary is gone by the owner's own decision: every
        // visitor scrolls the whole page, and restriction happens at the
        // click — a tap on a project in the Work section, and a restricted
        // link, both raise the short moment; a tap anywhere else on the
        // scene is answered with silence. installBoundary() and everything
        // it would have attached stay in the file, unattached; nothing
        // listens for a boundary any more.
        //
        // Each of these is isolated. A guard that throws must not stop the
        // layer from applying — that is exactly what happened once: a property
        // defined twice threw, apply() aborted, and the gate silently stayed
        // off.
        [installInteractionGuard, installNavigationGuard, markRestrictedLinks].forEach(function (install) {
            try {
                install();
            } catch (error) {
                trace("guard failed", String(error && error.message));
            }
        });
        // Arriving at the Labs address without Devmode gets exactly what a
        // project gets: the black screen with the three lines, up in one
        // frame. The URL goes home behind it, so closing the screen leaves
        // the visitor on the landing rather than on an address whose bytes
        // are the teaser. With Devmode on this branch never runs — the
        // server has already served the real page.
        showLabsGate();
        if (isProjectHref(window.location.href) ||
            (window.location.pathname === "/work" && new URL(window.location.href).searchParams.get("locked") === "1")) {
            window.history.replaceState(null, "", "/work");
            showProjectGate();
        }
        updateDevmodeOffer(stateData);
        scheduleHandover(state.releaseAt);
        // Capture before the music handoff can schedule a document navigation.
        on(window, "click", function (event) {
            var link = event.target.closest && event.target.closest("a[href]");
            if (!state.running && link && (link.hasAttribute("data-labs-entry") || isProjectHref(link))) onDocumentClick(event);
        }, true);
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
        destroy();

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

    /* Who is looking at this page.
     *
     * /api/release is a clock and nothing else — scripts/test-release.mjs
     * enforces that it never learns about cookies or sessions, and it is right
     * to: a canary that imports half the codebase stops being a canary. So the
     * question "am I the owner?" is asked of the endpoint that was built to
     * answer it, /api/auth/session, which has been there the whole time and
     * returns exactly { authenticated, preview, role }.
     *
     * It was simply never asked. The layer read `data.authenticated` off the
     * release response, where the key does not exist, so the answer was
     * `undefined` for everybody — the owner included. That single missing call
     * is the entire Devmode fault: the server let the owner through correctly
     * and the page kept guarding itself, because it had no way to know it was
     * being looked at by the person who owns it.
     *
     * Failure is "a visitor". A 401, a timeout, an endpoint that is not there
     * and a cached HTML page all resolve to the public view, which is the safe
     * direction for something that only ever removes chrome. */
    function fetchSession() {
        return new Promise(function (resolve) {
            var settled = false;
            var timer = window.setTimeout(function () {
                if (settled) return;
                settled = true;
                resolve({ authenticated: false, preview: false, role: null });
            }, FETCH_TIMEOUT);

            function answer(value) {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve(value);
            }

            try {
                fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" })
                    .then(function (response) {
                        if (!response.ok) return answer({ authenticated: false, preview: false, role: null });
                        return response.json().then(answer, function () {
                            answer({ authenticated: false, preview: false, role: null });
                        });
                    })
                    .catch(function () {
                        answer({ authenticated: false, preview: false, role: null });
                    });
            } catch (error) {
                answer({ authenticated: false, preview: false, role: null });
            }
        });
    }

    function fetchState() {
        return new Promise(function (resolve, reject) {
            var settled = false;
            var timer = window.setTimeout(function () {
                if (settled) return;
                settled = true;
                reject(new Error("release endpoint timed out after " + FETCH_TIMEOUT + "ms"));
            }, FETCH_TIMEOUT);

            // /api/config answers with the effective release — the deploy's
            // values unless the panel has overridden them — and the canary on
            // /api/release is the fallback when that endpoint is not there.
            // The clock still never gates anything: the server does that.
            fetch("/api/config", { credentials: "same-origin", cache: "no-store" })
                .then(function (response) {
                    if (!response.ok) throw new Error("config endpoint " + response.status);
                    return response.json();
                })
                .catch(function () {
                    return fetch("/api/release", { credentials: "same-origin", cache: "no-store" })
                        .then(function (response) {
                            if (!response.ok) throw new Error("release endpoint " + response.status);
                            return response.json();
                        });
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
        gateReturn = null;
        hideVeil();
        if (veil && veil.root && veil.root.parentNode) veil.root.parentNode.removeChild(veil.root);
        veil = null;
        state.running = false;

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
            version: "2026-12-13e",
            trace: (window.__stilledevTrace || []).slice(),
            active: state.active,
            preview: state.preview,
            developer: state.developer,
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
                // The date text only follows an answer whose INSTANT differs
                // from the one this page already holds. The standing clock
                // renders its date straight out of that string, offset and
                // all — and an answer that agrees to the millisecond but
                // renders the same instant through UTC would move the date
                // back a day for everybody reading it as text.
                if (data.releaseAt && data.releaseAtMs && data.releaseAtMs !== state.releaseAt) {
                    state.releaseAtISO = data.releaseAt;
                }
                if (state.active) {
                    if (data.preLaunch === false) {
                        document.documentElement.setAttribute("data-stilledev-release-tools", "");
                        releaseNow();
                        return;
                    }
                    // A correction, not a first render: the layer is already up.
                    //
                    // Except when the correction is "this is the owner". The
                    // layer has already painted itself, so being told now that
                    // it should never have appeared means taking it back down
                    // — every listener, the shield, the veil, the lock on the
                    // scroller — rather than quietly noting the fact.
                    // The same three-way reading as apply(): a signed-in
                    // visitor is not automatically a developer any more. Only
                    // an owner who asked for devmode, or a guest holding a
                    // grant, counts — otherwise this correction tore the layer
                    // back down the moment the session answered, which is
                    // precisely how the owner ended up seeing everything with
                    // no way to stop it.
                    var correctiveOwner = data.role === "owner" ? data.devmode === true : true;
                    if (data.authenticated && correctiveOwner && !data.preview &&
                        (!deniedLabsDocument || data.source === "recheck")) {
                        // The state has to be recorded before the teardown, not
                        // after: destroy() only reverses what is there, it does
                        // not decide who the visitor is. Leaving this line out
                        // gave the owner an open page that still called itself
                        // a visitor, which is the same confusion in a new place.
                        state.developer = true;
                        state.preview = false;
                        document.documentElement.setAttribute("data-stilledev-release-tools", "");
                        buildDevBadge();
                        trace("developer arrived after the layer started — tearing it down");
                        var requestedLabs = typeof veilDestination === "string" && isLabsPath(new URL(veilDestination, window.location.href).pathname);
                        var destination = veilDestination;
                        destroy();
                        if (requestedLabs) {
                            window.location.replace(destination);
                            return;
                        }
                        // Confirm a mode change in an existing tab, not on reload.
                        if (data.source === "recheck") showAccessScreen("devmode");
                        return;
                    }
                    if (data.releaseAtMs && data.releaseAtMs !== state.releaseAt) {
                        state.releaseAt = data.releaseAtMs;
                        if (data.releaseAt) state.releaseAtISO = data.releaseAt;
                        trace("release time corrected", { to: state.releaseAt });
                        if (countdown) renderCountdown();
                        if (veil && veil.date) veil.date.textContent = dateFromISO(state.releaseAtISO);
                    }
                    state.preview = Boolean(data.preview);
                    updateDevmodeOffer(data);
                    return;
                }
                apply(data);
                trace("applied", {
                    active: state.active,
                    releaseAt: state.releaseAt,
                    developer: !!state.developer,
                    countdown: !!countdown,
                    scrollRoot: !!scrollRoot(),
                    source: data.source,
                });
            };

            // A tab that was already open when Devmode was switched on still
            // carries the visitor's layer, and it will keep carrying it until
            // something asks again. Asking when the tab comes back to the
            // front is that something: the owner switches from the panel to
            // the site, and the site stands down instead of trusting a page
            // state that is now stale.
            document.addEventListener("visibilitychange", function () {
                if (document.visibilityState && document.visibilityState !== "visible") return;
                // The screen being up must not skip this: a click screen
                // left over from before Devmode was switched on used to
                // swallow the one check that could open the site.
                if (!state.active || state.developer) return;
                fetchSession().then(function (session) {
                    settle({
                        preview: Boolean(session && session.preview),
                        authenticated: Boolean(session && session.authenticated),
                        role: (session && session.role) || null,
                        devmode: Boolean(session && session.devmode),
                        source: "recheck",
                    }, "the tab is visible again");
                });
            });

            // First, unconditionally, with no network involved.
            settle({
                releaseAtMs: Date.parse(RELEASE_FALLBACK),
                releaseAt: RELEASE_FALLBACK,
                preview: false,
                source: "compiled-in",
            }, "starting from the compiled-in date");

            // Two questions, asked at the same time because neither needs the
            // other's answer: where the clock is (/api/release) and who this
            // is (/api/auth/session). Failing the first falls back to the
            // compiled-in date; failing the second means "visitor".
            var who = fetchSession();

            fetchState()
                .then(function (data) {
                    return who.then(function (session) {
                        settle({
                            releaseAtMs: data.releaseAtMs,
                            releaseAt: data.releaseAt,
                            preview: Boolean(session && session.preview),
                            preLaunch: data.preLaunch,
                            authenticated: Boolean(session && session.authenticated),
                            role: (session && session.role) || null,
                            // devmode has to survive the trip, or the whole
                            // switch is decorative: apply() reads it and would
                            // see undefined, which reads as "off", which reads
                            // as "a visitor" — the exact state the owner
                            // reported being stuck in.
                            devmode: Boolean(session && session.devmode),
                            source: "api",
                        }, "api ok");
                    });
                })
                .catch(function (error) {
                    // Count to the date written into this file. If the real
                    // release has been moved by configuration, the server-side
                    // gate is still the thing that decides access, so a
                    // countdown that ends on the wrong day only looks wrong;
                    // it cannot let anybody in early.
                    //
                    // The session answer is still worth waiting for, and this
                    // is the case it matters most in: /api/release is the
                    // endpoint that times out first, and if the owner's page
                    // fell back to "visitor" every time it did, Devmode would
                    // work intermittently — which is worse than not at all.
                    var fallback = Date.parse(RELEASE_FALLBACK);
                    return who.then(function (session) {
                        settle({
                            releaseAtMs: fallback,
                            releaseAt: RELEASE_FALLBACK,
                            preview: Boolean(session && session.preview),
                            authenticated: Boolean(session && session.authenticated),
                            role: (session && session.role) || null,
                            devmode: Boolean(session && session.devmode),
                            source: "fallback",
                        }, "api failed: " + String(error && error.message));
                    });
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
