(() => {
    const dialog = document.querySelector("#stilledev-conversation");
    if (!dialog) return;
    const choices = dialog.querySelector("[data-conversation-choices]");
    const forms = [...dialog.querySelectorAll("form[data-mode]")];
    const title = dialog.querySelector("#conversation-title");
    const kicker = dialog.querySelector("[data-conversation-kicker]");
    const counter = dialog.querySelector("[data-conversation-count]");
    const privateCount = dialog.querySelector("[data-private-count]");
    const replyTools = dialog.querySelector(".reply-tools");
    const feedback = dialog.querySelector(".draft-feedback");
    const copyAnswer = dialog.querySelector("[data-copy-answer]");
    let answeredQuestion = "";
    const titles = { private: "Message Oliver", ai: "Ask BudAI" };
    const kickers = { "": "Stilledev　 /　 Contact", private: "Private message", ai: "AI assistant by Stilledev" };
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
        let bounds, frame=0, x=0, y=0;
        choice.addEventListener("pointerenter",()=>{ bounds=choice.getBoundingClientRect(); });
        choice.addEventListener("pointermove",e=>{
            if(reduced.matches || e.pointerType==="touch" || !bounds?.width) return;
            x=(e.clientX-bounds.left)/bounds.width-.5;
            y=(e.clientY-bounds.top)/bounds.height-.5;
            if(!frame) frame=requestAnimationFrame(()=>{
                frame=0;
                choice.style.setProperty("--shift",x*26+"px");
                choice.style.setProperty("--rise",y*16+"px");
                choice.style.setProperty("--tilt",x*12+"deg");
            });
        });
        choice.addEventListener("pointerleave",()=>{
            cancelAnimationFrame(frame);
            frame=0;
            for(const prop of ["--shift","--rise","--tilt"]) choice.style.removeProperty(prop);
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
        title.textContent = mode==="private" && dialog.classList.contains("project-inquiry") ? "Your project." : titles[mode] || "Ask me anything.";
        if (kicker) kicker.textContent = kickers[mode] || kickers[""];
        dialog.dataset.mode = mode || "menu";
        dialog.scrollTop = 0;
        const chosen = forms.find(form => !form.hidden);
        const panel = chosen || choices;
        if(!reduced.matches) panel.animate?.([{opacity:0,transform:"translateY(7px)"},{opacity:1,transform:"none"}],
            {duration:260,easing:"ease-out"});
        (chosen?.querySelector("input,textarea") || choices.querySelector("button")).focus({preventScroll:true});
    }

    function isTyping(target) {
        return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
    }

    function open(trigger = document.activeElement) {
        if (dialog.open || document.documentElement.hasAttribute("data-prelaunch-locked")) return;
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
        dialog.classList.toggle("project-inquiry",trigger?.dataset?.openConversation === "project");
        if (dialog.classList.contains("project-inquiry")) select("private");
        else if (trigger?.dataset?.openConversation === "brief") openBrief();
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
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing && isTyping(event.target)) {
            event.preventDefault();
            event.target.form?.requestSubmit();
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
        privateCount.textContent = privateTextarea.value.length + " / " + privateTextarea.maxLength;
    };
    if (aiTextarea) {
        aiTextarea.addEventListener("input", updateCount);
        privateTextarea.addEventListener("input",updateCount);
        updateCount();
    }
    // Keep an edited draft intact. Selecting a different starter only
    // replaces the text if it still matches an unedited template.
    const service=privateTextarea.form.elements.namedItem("service");
    const guide=dialog.querySelector("[data-guide]");
    const tip=dialog.querySelector("#brief-tip");
    function refreshTip() {
        tip.textContent=({
            "Website":"Which page matters most? Tell Oliver what someone should do when they get there.",
            "Software":"Walk through one task you do today. Include the step you wish you could skip.",
            "AI workflow":"Give one example input and the result you want. Leave out personal data.",
            "IT support":"Device, error message, what changed. No passwords. Even I know that."
        })[service.value] || "Start with one thing that should be easier. I’m a feature, so I’m biased.";
    }
    guide.onclick=()=>{
        tip.hidden=!tip.hidden;
        guide.setAttribute("aria-expanded",String(!tip.hidden));
        refreshTip();
    };
    service.addEventListener("change",()=>{
        refreshTip();
        privateTextarea.placeholder=({
            Website:"What should someone be able to do on your site?",
            Software:"Which task should the software make easier?",
            "AI workflow":"What comes in, and what should happen next?",
            "IT support":"What stopped working? Leave out any passwords."
        })[service.value] || "What are you building, and who is it for?";
    });
    let starter="";
    for(const chip of dialog.querySelectorAll("[data-starter]")){
        chip.addEventListener("click",()=>{
            service.value=chip.textContent.trim();
            service.dispatchEvent(new Event("input",{bubbles:true}));
            refreshTip();
            const field=privateTextarea;
            const firstLine="I’m interested in "+chip.dataset.starter+".";
            if(!field.value.trim() || field.value===brief || field.value===starter){
                starter=firstLine+"\n\nMy goal is ";
                fillDraft(field,starter);
            } else if(!field.value.includes(firstLine)) {
                const addition="\n\n"+firstLine;
                if(field.value.length+addition.length<=field.maxLength) fillDraft(field,field.value+addition);
            }
            field.focus();
            field.setSelectionRange(field.value.length,field.value.length);
        });
    }
    dialog.querySelector("[data-question-draft]").addEventListener("click",()=>{
        const draft=privateTextarea.value;
        const text=answeredQuestion.trim();
        const next=draft.includes(text)?draft:(draft.trim()?draft+"\n\n":"")+text;
        if(next.length>privateTextarea.maxLength) {
            feedback.textContent="Your draft is too long to add this question. Shorten it in Message Oliver first.";
            return;
        }
        feedback.textContent="";
        select("private");
        fillDraft(privateTextarea,next);
    });
    copyAnswer.hidden=!navigator.clipboard?.writeText;
    copyAnswer.addEventListener("click",async()=>{
        const answer=aiTextarea.form.querySelector("output").textContent;
        try {
            await navigator.clipboard.writeText(answer);
            feedback.textContent="Answer copied.";
        } catch { feedback.textContent="Select the answer to copy it manually."; }
    });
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
            const ai=form.dataset.mode==="ai";
            if(ai) {
                replyTools.hidden=true;
                feedback.textContent="";
            }
            const payload=Object.fromEntries(new FormData(form));
            if(!ai && (!payload.name.trim() || payload.message.trim().length<6 ||
                payload.message.trim()===brief.trim() || payload.message.trim()===starter.trim())) {
                status.textContent="Add your name and describe the result you want before sending.";
                (!payload.name.trim()?form.elements.namedItem("name"):privateTextarea).focus();
                return;
            }
            submit.disabled = true;
            dialog.dataset.busy = "true";
            if (email) email.hidden = true;
            status.textContent = form.dataset.mode === "ai" ? "BudAI is thinking…" : "Sending…";

            const signal = detail => {
                if (!ai) window.dispatchEvent(new CustomEvent("stilledev-signal", { detail }));
            };
            signal("sending");
            let confirmed=false;
            let answered=false;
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
                    answered=ai;
                    return;
                }
                const result = await response.json();
                status.textContent = response.ok ? result.reply : result.error;
                answered=ai && response.ok;
                confirmed = !ai && response.ok && typeof result.reply === "string" && !!result.reply.trim() && !result.error;
                if (confirmed) status.textContent = "Signal received. " + result.reply;
                if (confirmed && Object.entries(payload).every(([key,value])=>form.elements.namedItem(key).value===value)) {
                    requestId = "";
                    form.reset();
                    service.dispatchEvent(new Event("change"));
                    tip.hidden=true;
                    guide.setAttribute("aria-expanded","false");
                    updateCount();
                }
            } catch {
                showFallback(form, payload, status);
                answered=ai;
            } finally {
                signal(confirmed ? "sent" : "");
                if(answered){
                    answeredQuestion=payload.message;
                    replyTools.hidden=false;
                    if(dialog.open && !form.hidden) status.scrollIntoView({block:"nearest"});
                }
                if(!ai && dialog.open && !form.hidden) status.scrollIntoView({block:"nearest"});
                submit.disabled = false;
                delete dialog.dataset.busy;
            }
        });
    }
})();
