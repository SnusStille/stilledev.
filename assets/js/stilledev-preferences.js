(() => {
    const key = "stilledev.preferences";
    const lifetime = 180 * 24 * 60 * 60 * 1000;
    let preference = null;
    let sessionMuted;

    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && typeof saved.rememberAudio === "boolean" &&
            Number.isFinite(saved.expires) && saved.expires > Date.now()) {
            preference = saved;
        } else {
            localStorage.removeItem(key);
        }
    } catch {
        // Preferences still apply for the current page when browser storage is unavailable.
    }

    function save() {
        try {
            localStorage.setItem(key, JSON.stringify(preference));
        } catch {
            // The in-memory choice is already active.
        }
    }

    window.StilledevPreferences = {
        remembersAudio() {
            return preference?.rememberAudio === true;
        },
        readMuted() {
            return sessionMuted ?? (preference?.rememberAudio ? preference.muted : undefined);
        },
        setMuted(muted) {
            sessionMuted = Boolean(muted);
            if (preference?.rememberAudio) {
                preference.muted = sessionMuted;
                save();
            }
        },
    };

    document.addEventListener("DOMContentLoaded", () => {
        const panel = document.createElement("section");
        panel.className = "cookie-panel";
        panel.id = "cookie-settings";
        panel.setAttribute("aria-labelledby", "cookie-settings-title");
        panel.hidden = true;
        panel.innerHTML = `
            <h2 id="cookie-settings-title">Cookie settings</h2>
            <p class="cookie-panel-details">We use browser storage to save your choice. Accept cookies to remember your sound setting between visits. Details in the <a href="/legal/cookies">Cookie Policy</a>.</p>
            <p class="cookie-panel-status" aria-live="polite"></p>
            <div class="cookie-panel-actions">
                <button type="button" class="cookie-panel-allow">Accept cookies</button>
                <button type="button" class="cookie-panel-essential">Reject cookies</button>
            </div>`;
        document.body.append(panel);
        for (const type of ["touchstart", "touchmove", "touchend"]) {
            panel.addEventListener(type, event => {
                if (document.body.classList.contains("stilledev-policy-open")) event.stopPropagation();
            }, { passive: true });
        }
        const status = panel.querySelector(".cookie-panel-status");
        const essential = panel.querySelector(".cookie-panel-essential");
        const allow = panel.querySelector(".cookie-panel-allow");
        const details = panel.querySelector(".cookie-panel-details");
        const english = details.innerHTML;
        let opener;

        function open(button) {
            opener = button;
            const swedish = (button?.closest("[lang]")?.lang || document.documentElement.lang) === "sv";
            panel.lang = swedish ? "sv" : "en";
            panel.querySelector("h2").textContent = swedish ? "Cookieinställningar" : "Cookie settings";
            details.innerHTML = swedish
                ? 'Vi använder webbläsarlagring för att spara ditt val. Acceptera kakor om du vill komma ihåg ljudinställningen mellan besök. Läs vår <a href="/legal/sv/cookies">cookiepolicy</a>.'
                : english;
            allow.textContent = swedish ? "Acceptera kakor" : "Accept cookies";
            essential.textContent = swedish ? "Avvisa kakor" : "Reject cookies";
            const choice = preference?.rememberAudio
                ? (swedish ? "Kom ihåg ljudinställningen" : "Remember sound setting")
                : (swedish ? "Endast nödvändiga" : "Essential only");
            status.textContent = preference ? (swedish ? "Nuvarande val: " : "Current choice: ") + choice : "";
            panel.hidden = false;
            if (opener) allow.focus();
        }

        function close() {
            panel.hidden = true;
            opener?.focus();
        }

        function choose(rememberAudio) {
            const muted = window.StilledevPreferences.readMuted();
            preference = { rememberAudio, expires: Date.now() + lifetime };
            if (typeof muted === "boolean") {
                sessionMuted = muted;
                if (rememberAudio) preference.muted = muted;
            }
            save();
            window.dispatchEvent(new Event("stilledev-audio-preference"));
            close();
        }

        essential.addEventListener("click", () => choose(false));
        allow.addEventListener("click", () => choose(true));
        details.addEventListener("click", event => {
            if (event.target.closest("a") && event.button === 0 &&
                !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) panel.hidden = true;
        });
        panel.addEventListener("keydown", event => {
            if (event.key === "Escape") close();
        });
        document.querySelectorAll("[data-cookie-settings]").forEach(button => { button.hidden = false; });
        document.addEventListener("click", event => {
            const button = event.target.closest("[data-cookie-settings]");
            if (button) open(button);
        });
        if (!preference && document.body.hasAttribute("data-cookie-notice")) open();
    });
})();
