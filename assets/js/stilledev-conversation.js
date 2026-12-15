(() => {
    const dialog = document.querySelector("#stilledev-conversation");
    if (!dialog) return;
    const choices = dialog.querySelector("[data-conversation-choices]");
    const forms = [...dialog.querySelectorAll("form[data-mode]")];
    const title = dialog.querySelector("#conversation-title");
    const kicker = dialog.querySelector("[data-conversation-kicker]");
    const counter = dialog.querySelector("[data-conversation-count]");
    const titles = { private: "Message Oliver", ai: "Ask BudAI" };
    const kickers = { "": "Stilledev", private: "Private message", ai: "AI assistant by Stilledev" };
    const brief = "What I’m building:\n\nWho it’s for:\n\nTarget launch and budget:\n";
    const example = "How could AI help automate my workflow?";
    const aiTextarea = dialog.querySelector('form[data-mode="ai"] textarea[name="message"]');
    const privateTextarea = dialog.querySelector('form[data-mode="private"] textarea[name="message"]');
    const triggerSelector = "[data-open-conversation]";
    let opener;
    let sceneLock;
    let stageLock;

    // A small signal made only from local geometry. No audio or message data.
    const trace = dialog.querySelector(".conversation-trace");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const svgNS = "http://www.w3.org/2000/svg";
    const wire = document.createElementNS(svgNS,"svg");
    wire.setAttribute("viewBox","0 0 680 36");
    wire.setAttribute("preserveAspectRatio","none");
    for (let i=0;i<8;i++) {
        const path = document.createElementNS(svgNS,"path");
        let d = "";
        for(let x=0;x<=680;x+=4) {
            const u=(x-340)/75;
            const y=18+(9+1.1*i)*Math.sin(3*u+i*.42)*Math.exp(-u*u*.35);
            d+=(x?"L":"M")+x+","+y.toFixed(2);
        }
        path.setAttribute("d",d);
        path.style.animationDelay=(-.21*i)+"s";
        wire.appendChild(path);
    }
    trace.appendChild(wire);
    for(const choice of choices.querySelectorAll(".conversation-choice")){
        choice.addEventListener("pointermove",e=>{
            if(reduced.matches || e.pointerType==="touch") return;
            const box=choice.getBoundingClientRect();
            const p=(e.clientX-box.left)/box.width;
            choice.style.setProperty("--light-x",p*100+"%");
            choice.style.setProperty("--shift",(p-.5)*24+"px");
        });
        choice.addEventListener("pointerleave",()=>{
            choice.style.removeProperty("--light-x");choice.style.removeProperty("--shift");
        });
    }
    let pulse;
    dialog.addEventListener("input",()=>{
        if(reduced.matches || !wire.animate) return;
        pulse?.cancel();
        pulse=wire.animate([{transform:"scaleY(.5)"},{transform:"scaleY(1.18)"},{transform:"scaleY(1)"}],{duration:380});
    });

    function select(mode) {
        choices.hidden = Boolean(mode);
        for (const form of forms) form.hidden = form.dataset.mode !== mode;
        title.textContent = titles[mode] || "Ask me anything.";
        if (kicker) kicker.textContent = kickers[mode] || kickers[""];
        dialog.dataset.mode = mode || "menu";
        dialog.scrollTop = 0;
        const chosen = forms.find(form => !form.hidden);
        // Restart the panel animation so switching modes feels like a page turn.
        const panel = chosen || choices;
        panel.style.animation = "none";
        void panel.offsetWidth;
        panel.style.animation = "";
        (chosen?.querySelector("input, textarea") || choices.querySelector("button")).focus();
    }

    function isTyping(target) {
        return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
    }

    function open(trigger = document.activeElement) {
        if (dialog.open) return;
        opener = trigger;
        dialog.showModal();
        const scene = window.GLUI;
        if (scene && !sceneLock) {
            sceneLock = { scene, previous: scene.PREVENT_INTERACTION };
            scene.PREVENT_INTERACTION = true;
        }
        const stage = document.querySelector("#Stage");
        if (stage && !stageLock) {
            stageLock = { stage, previous: stage.inert };
            stage.inert = true;
        }
        if (trigger?.dataset?.openConversation === "brief") openBrief();
        else select("");
    }

    function fillDraft(field, text) {
        field.value = text;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.focus();
    }

    function openBrief() {
        select("private");
        if (!privateTextarea.value.trim()) fillDraft(privateTextarea, brief);
        else privateTextarea.focus();
    }

    dialog.addEventListener("cancel", event => {
        if (!dialog.dataset.mode || dialog.dataset.mode === "menu") return;
        event.preventDefault();
        select("");
    });

    dialog.addEventListener("close", () => {
        if (dialog.open) return;
        if (sceneLock) {
            sceneLock.scene.PREVENT_INTERACTION = sceneLock.previous;
            sceneLock = undefined;
        }
        if (stageLock) {
            stageLock.stage.inert = stageLock.previous;
            stageLock = undefined;
        }
        opener?.focus({ preventScroll: true });
    });

    // Hydra listens for mouse and touch input on window, outside the browser's modal focus scope.
    for (const type of [
        "pointerdown", "pointermove", "pointerup", "pointercancel", "mousedown", "mousemove", "mouseup",
        "touchstart", "touchmove", "touchend", "touchcancel", "click", "dblclick", "auxclick",
        "contextmenu", "wheel", "keydown", "keyup",
    ]) {
        dialog.addEventListener(type, event => event.stopPropagation());
    }

    // The trigger is projected over the canvas. Its press must never reach the canvas hit test.
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend"]) {
        document.addEventListener(type, event => {
            if (event.target.closest?.(triggerSelector)) event.stopPropagation();
        }, { capture: true, passive: true });
    }
    document.addEventListener("click", event => {
        const trigger = event.target.closest?.(triggerSelector);
        if (!trigger) return;
        event.preventDefault();
        event.stopPropagation();
        open(trigger);
    }, true);
    document.addEventListener("keydown", event => {
        const trigger = event.target.closest?.(triggerSelector);
        if (!trigger?.matches("input, textarea") || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        event.stopPropagation();
        open(trigger);
    }, true);

    function studioAnswer(question) {
        const words = question.toLowerCase();
        if (/kontakt|contact|mail|e-post|instagram|linkedin/.test(words)) {
            return "Contact Oliver at info@stilledev.se. You can also use Message Oliver privately here.";
        }
        if (/pris|kostnad|budget|price|quote|cost|offert/.test(words)) {
            return "Pricing depends on the scope. Send Oliver a short brief with your goals, budget and timing to discuss a quote.";
        }
        if (/göteborg|gothenburg|var.*finns|location|based|sweden|sverige/.test(words)) {
            return "Stilledev EF is based in Gothenburg, Sweden.";
        }
        if (/automat|workflow|process|integrat/.test(words)) {
            return "We automate repeated work: workflows, business processes and connections between the tools you already use.";
        }
        if (/\bai\b|assistant|chatbot|artificiell/.test(words)) {
            return "We build AI solutions: assistants, intelligent applications and AI connected to your own systems.";
        }
        if (/mjukvara|software|system|app|platform|plattform/.test(words)) {
            return "We build custom software: web applications, business systems and digital platforms shaped around how you work.";
        }
        if (/produkt|product|budai/.test(words)) {
            return "BudAI is our own product. It answers questions about Stilledev on this site. You can open it from the menu.";
        }
        if (/stilledev|tjänst|services|webb|website|hemsida|design|projekt|project|build/.test(words)) {
            return "We build websites, software and AI solutions — designed around your business and built for your future.";
        }
        return "Try asking what Stilledev builds, where we are based, how to get a quote, or how to contact Oliver.";
    }

    function showFallback(form, payload, status) {
        if (form.dataset.mode === "ai") {
            status.textContent = "Studio guide · automatic answers\n" + studioAnswer(payload.message);
            return;
        }

        const fallback = form.querySelector("[data-email-fallback]");
        const body = "Name: " + payload.name + "\nReply email: " + payload.email + "\n\n" + payload.message;
        fallback.href = "mailto:info@stilledev.se?subject=" +
            encodeURIComponent("Private message to Oliver") + "&body=" + encodeURIComponent(body);
        fallback.hidden = false;
        status.textContent = "Website delivery is unavailable. Your message is ready to send in your email app.";
    }

    window.StilledevConversation = {
        open,
        blocksScene: event => dialog.open || Boolean(event.target?.closest?.(triggerSelector)),
    };
    document.querySelectorAll(triggerSelector).forEach(trigger => {
        trigger.hidden = false;
        trigger.setAttribute("aria-haspopup", "dialog");
        trigger.setAttribute("aria-controls", dialog.id);
    });
    dialog.querySelectorAll("[data-select-mode]").forEach(button => {
        button.addEventListener("click", () => select(button.dataset.selectMode));
    });
    dialog.addEventListener("keydown", event => {
        if (event.key === "Escape" && !event.isComposing) {
            event.preventDefault();
            if(dialog.dataset.mode==="menu") dialog.close();
            else select("");
            return;
        }
        if (isTyping(event.target)) return;
        if (dialog.dataset.mode !== "menu") return;
        if (event.key === "1" || event.key === "2") {
            event.preventDefault();
            select(event.key === "1" ? "private" : "ai");
        }
    });
    dialog.querySelector("[data-conversation-brief]").addEventListener("click", openBrief);
    dialog.querySelector("[data-conversation-example]").addEventListener("click", () => {
        select("ai");
        if (!aiTextarea.value.trim()) fillDraft(aiTextarea, example);
    });
    const updateCount = () => {
        if (!counter || !aiTextarea) return;
        counter.textContent = aiTextarea.value.length + " / " + aiTextarea.maxLength;
    };
    if (aiTextarea) {
        aiTextarea.addEventListener("input", updateCount);
        updateCount();
    }
    dialog.querySelectorAll("[data-prompt-chip]").forEach(chip => {
        chip.addEventListener("click", () => {
            fillDraft(aiTextarea, chip.dataset.promptChip);
        });
    });
    for (const form of forms) {
        const status = form.querySelector("[data-conversation-status]");
        const submit = form.querySelector('[type="submit"]');
        const email = form.querySelector("[data-email-fallback]");
        let requestId = "";
        form.addEventListener("input", () => {
            requestId = "";
            if (email) email.hidden = true;
        });
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (submit.disabled) return;
            submit.disabled = true;
            dialog.dataset.busy = "true";
            if (email) email.hidden = true;
            status.textContent = form.dataset.mode === "ai" ? "BudAI is thinking…" : "Sending…";

            const payload = Object.fromEntries(new FormData(form));
            try {
                requestId ||= crypto.randomUUID();
                const response = await fetch("/api/conversation", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ...payload, mode: form.dataset.mode, requestId }),
                    signal: AbortSignal.timeout(25_000),
                });
                if ([404, 502, 503, 504].includes(response.status)) {
                    showFallback(form, payload, status);
                    return;
                }
                const result = await response.json();
                status.textContent = response.ok ? result.reply : result.error;
                if (response.ok && form.dataset.mode === "private") {
                    requestId = "";
                    form.reset();
                    updateCount();
                }
            } catch {
                showFallback(form, payload, status);
            } finally {
                submit.disabled = false;
                delete dialog.dataset.busy;
            }
        });
    }
})();
