(() => {
    const root=document.querySelector(".crm"), panel=document.querySelector("[data-panel]");
    if (!root || !panel) return;
    const view=root.querySelector("[data-crm-content]"), status=root.querySelector("[data-crm-status]");
    const stage=root.querySelector("select"), tabs=root.querySelectorAll("[data-work]");
    let page=0, projects=false, busy=false, version=0;
    const date=v=>new Date(v).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
    function node(tag,text,cls) {
        const n=document.createElement(tag);
        if (text) n.textContent=text;
        if (cls) n.className=cls;
        return n;
    }
    function button(text,run,cls) {
        const b=node("button",text,cls);
        b.type="button";
        b.onclick=run;
        return b;
    }
    function field(tag,label,value,max=120) {
        const n=node(tag);
        n.setAttribute("aria-label",label);
        n.placeholder=label;
        n.value=value||"";
        n.maxLength=max;
        return n;
    }
    function choice(label,values,selected) {
        const s=node("select");
        s.setAttribute("aria-label",label);
        for(const v of values) s.add(new Option(v,v,false,selected===v));
        return s;
    }
    async function run(action,args,render,success="") {
        if(busy) return;
        const id=++version;
        busy=true;
        root.inert=true;
        status.textContent="Working…";
        try {
            const response=await fetch("/api/admin/data",{method:"POST",headers:{"Content-Type":"application/json"},
                body:JSON.stringify({action:"crm-"+action,...args}),cache:"no-store",signal:AbortSignal.timeout(20000)});
            const result=await response.json();
            if(id!==version || panel.hidden) return;
            if(!response.ok) throw Error(result.error||"Please sign in again.");
            status.textContent=success;
            busy=root.inert=false;
            render(result);
        } catch(e) {
            if(id===version) status.textContent=e.name==="TimeoutError"?"No confirmation. Retry without changing the message.":e.message;
        } finally {
            if(id===version) busy=root.inert=false;
        }
    }
    function save(action,data,after,msg="Saved.") {
        run(action,data,()=>{
            window.dispatchEvent(new Event("crm-updated"));
            after(msg);
        });
    }
    function projectCard(p,customer) {
        const card=node("article",null,"crm-card");
        const phase=choice("Project phase",["discovery","development","review","delivered"],p.phase);
        const next=field("input","Next step",p.next_step,500);
        const feedback=node("small");
        card.append(node("small",customer.name+" · "+customer.email),node("h3",p.title),phase,next,
            button("Save project",()=>run("project",{id:p.id,phase:phase.value,next:next.value},()=>{feedback.textContent="Saved.";}),"primary"),feedback);
        card.append(button("New order",()=>window.dispatchEvent(new CustomEvent("stilledev-order",{
            detail:{project_id:p.id,title:p.title,customer_name:customer.name,customer_email:customer.email}
        }))));
        return card;
    }
    function list(msg="") {
        stage.hidden=projects;
        tabs.forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.work==="projects")===projects)));
        run(projects?"projects":"list",{stage:stage.value,offset:page*20},({rows,more})=>{
            view.replaceChildren();
            if(!rows.length) view.append(node("p",projects?"Convert an inquiry to start your first project.":"No inquiries in this view."));
            for(const l of rows) {
                if(projects) {view.append(projectCard(l,l.stille_customers));continue;}
                const row=button("",()=>read(l.id),"crm-row");
                row.append(node("strong",l.name),node("span",l.service),node("small",date(l.created_at)),
                    node("em",l.stage+(l.notified_at?"":" · Email pending")));
                view.append(row);
            }
            if(page) view.append(button("Previous",()=>{page--;list();}));
            if(more) view.append(button("Next",()=>{page++;list();}));
        },msg);
    }
    function read(id,msg="") {
        run("read",{id},({lead:l})=>{
            const reload=notice=>read(id,notice);
            const summary=node("article",null,"crm-card");
            summary.append(node("small",[l.service,l.timing,l.stage,date(l.created_at)].filter(Boolean).join(" · ")),
                node("h3",l.name),node("span",l.email),node("p",l.body));
            if(!l.notified_at) summary.append(button("Retry inbox notification",()=>save("notify",{id},reload,"Notification accepted.")));
            if(l.stage!=="won") {
                if(l.stage!=="review") summary.append(button(l.stage==="closed"?"Reopen":"Mark in review",()=>save("stage",{id,stage:"review"},reload)));
                if(l.stage!=="closed") summary.append(button("Close inquiry",()=>save("stage",{id,stage:"closed"},list)));
            }
            const back=button("← All inquiries",()=>list());
            view.replaceChildren(back,summary);
            back.focus({preventScroll:true});
            const send=(note)=>{
                const quote=note.kind==="quote";
                const question=(quote?"Send quote for "+note.amount+" SEK":"Send reply")+" to "+l.email+"?";
                if(window.confirm(question)) save("send",{id,...note},reload,"Email accepted by the provider.");
            };
            for(const mail of l.stille_outbox.sort((a,b)=>a.created_at.localeCompare(b.created_at))) {
                const card=node("article",null,"crm-card");
                card.append(node("small",[mail.kind,mail.amount_sek?mail.amount_sek+" SEK":"",date(mail.created_at),mail.sent_at?"Accepted":"Unconfirmed"].filter(Boolean).join(" · ")),node("p",mail.body));
                if(!mail.sent_at && l.stage!=="closed") card.append(button("Retry same email",()=>send({kind:mail.kind,key:mail.id,body:mail.body,amount:mail.amount_sek})));
                view.append(card);
            }
            if(l.stage==="closed") return;
            const compose=node("article",null,"crm-card");
            const kind=choice("Email type",["reply","quote"],"reply");
            const amount=field("input","Total in SEK",null,8);
            amount.inputMode="numeric";
            amount.hidden=true;
            const body=field("textarea","Write your reply",null,5000);
            let key=crypto.randomUUID();
            compose.oninput=()=>{key=crypto.randomUUID();};
            kind.onchange=()=>{
                amount.hidden=kind.value!=="quote";
                body.placeholder=amount.hidden?"Write your reply":"Scope, timing, VAT treatment and validity. The total is added automatically.";
            };
            compose.append(node("h3","Email "+l.name),kind,amount,body,button("Review & send",()=>{
                if(!body.value.trim()) return body.focus();
                if(!amount.hidden && !/^[1-9]\d{0,7}$/.test(amount.value)) return amount.focus();
                send({kind:kind.value,amount:Number(amount.value),body:body.value,key});
            },"primary"));
            view.append(compose);
            if(l.stage==="won") {
                const project=[l.stille_projects].flat().find(Boolean);
                if(project) view.append(projectCard(project,l));
            } else {
                const convert=node("article",null,"crm-card");
                const title=field("input","Project title",l.service+" · "+l.name);
                convert.append(node("h3","Register customer"),node("p","Creates an internal customer record and project. No login or invitation is sent."),title,
                    button("Convert to customer",()=>{
                        if(!title.value.trim()) return title.focus();
                        if(confirm("Register "+l.email+" and start this project?")) save("convert",{id,title:title.value},reload,"Project created.");
                    }));
                view.append(convert);
            }
        },msg);
    }
    tabs.forEach(b=>b.onclick=()=>{projects=b.dataset.work==="projects";page=0;list();});
    stage.onchange=()=>{page=0;list();};
    const messages=root.closest("#messages");
    function refresh() {
        if(panel.hidden) {
            version++;busy=root.inert=false;
            view.replaceChildren();status.textContent="";
        } else if(!messages.hidden && !view.children.length) list();
    }
    const observer=new MutationObserver(refresh);
    for(const n of [panel,messages]) observer.observe(n,{attributes:true,attributeFilter:["hidden"]});
    refresh();
})();
