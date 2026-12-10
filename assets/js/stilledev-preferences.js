(() => {
    if (window.StilledevContactBackdrop) return;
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
            <p>We use browser storage to save your choice. Accept cookies to remember your sound setting between visits. Details in <a href="/privacy#browser-storage">Privacy Notice</a></p>
            <p class="cookie-panel-status" aria-live="polite"></p>
            <div class="cookie-panel-actions">
                <button type="button" class="cookie-panel-allow">Accept cookies</button>
                <button type="button" class="cookie-panel-essential">Reject cookies</button>
            </div>`;
        document.body.append(panel);
        const status = panel.querySelector(".cookie-panel-status");
        const essential = panel.querySelector(".cookie-panel-essential");
        let opener;

        function open(button) {
            opener = button;
            const choice = preference?.rememberAudio ? "Remember sound setting" : "Essential only";
            status.textContent = preference ? "Current choice: " + choice : "";
            panel.hidden = false;
            if (opener) panel.querySelector("button").focus();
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
        panel.querySelector(".cookie-panel-allow").addEventListener("click", () => choose(true));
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
