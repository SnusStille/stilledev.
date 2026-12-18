// Only loaded by scripts/preview.mjs --review. The production build does
// not copy this file. Keep every example answer in this tab.
(() => {
    const status=document.querySelector(".status strong");
    status.textContent="Demo";
    document.querySelector("#composer + p").firstChild.textContent="Offline preview · Scripted replies. Nothing is saved or sent. Use example details only.";
    document.querySelector("#privacy").hidden=true;
    document.querySelector("#contact .check").lastChild.textContent=" Preview the last step. No request will be sent.";
    document.querySelector("#contact button").textContent="Finish demo";
    document.querySelector("#receipt small").textContent="Preview complete";
    document.querySelector("#receipt h2").textContent="Demo complete.";
    document.querySelector("#receipt p").textContent="Your example stayed in this tab. No request was sent.";
    const fields=["problem","device","timing","budget"];
    const replies=["Which device or service is this about? It’s fine to say you’re not sure.",
        "When would you like help?", "What would you feel comfortable spending in SEK? A limit or ‘not sure’ is fine.",
        "You can now review your example request."];
    let draft;
    const fetchResource=window.fetch.bind(window);
    window.fetch=async (url,options)=>{
        if(url!=="/api/conversation?studio=1")return fetchResource(url,options);
        const {action,message}=JSON.parse(options.body);
        if(action==="submit")return Response.json({submitted:true});
        if(action==="discard" || !draft)draft={transcript:[],revision:0,specification:{}};
        if(action==="message"){
            const index=Math.min(draft.revision++,3);
            draft.specification[fields[index]]=message;
            draft.transcript.push({role:"user",content:message},{role:"assistant",content:replies[index]});
            if(index===3)draft.estimate={service:"quick-fixes",pricing:"manual"};
        }
        return Response.json(draft);
    };
})();
