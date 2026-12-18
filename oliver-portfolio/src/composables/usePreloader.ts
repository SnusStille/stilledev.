import { ref, onMounted, watch, type Ref } from "vue";
import { resources } from "../utils/resources";
import { landingShader } from "./landingShader";

export const preloaderVisible = ref(true);

// A deep link into a project needs neither the room nor its loading shader.
export const usePreloader = (project:Ref<string|null|undefined>) => {
  const studioOpened=ref(!project.value);
  const root=document.querySelector<HTMLElement>(".preloader")!;
  const digits=root.querySelector("span")!, matrix=root.querySelector("pre")!;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let effect:ReturnType<typeof landingShader>|undefined;
  let start=0;
  let target=.25, progress=0, finishing=0, tick=0;
  function paint(now:number) {
    if (now-tick>32) {
      progress=reduced ? target : progress+(target-progress)*(1-Math.exp(-Math.min(85,now-tick)/160));
      tick=now;
      const pct=String(Math.round(progress*100));
      digits.textContent=pct;
      root.setAttribute("aria-valuenow",pct);
      const n=Math.round(496*progress);
      if (!reduced) matrix.textContent=Array.from({length:n},(_,i)=>
        i%31===30 ? "\n" : Math.random()>.94 ? pct[i%pct.length] : "/").join("");
      if (!finishing && target===1 && progress>=.995) {
        finishing=now;
        root.classList.add("preloader-hidden");
        document.body.classList.remove("is-loading");
        preloaderVisible.value=false;
      }
      effect?.draw((now-start)/1000,progress,finishing?Math.max(0,1-(now-finishing)/620):1);
      if (finishing && now-finishing>650) {
        effect?.destroy();
        root.remove();
        return;
      }
    }
    requestAnimationFrame(paint);
  }
  function loadStudio() {
    studioOpened.value=true;
    root.style.removeProperty("display");
    document.body.classList.add("is-loading");
    if(!reduced)effect=landingShader(root.querySelector("canvas")!);
    if(resources.isReady)target=1;
    else {
      resources.on("progress",value=>{target=Math.max(target,Math.min(1,.25+value*.75))});
      resources.startLoading();
    }
    start=tick=performance.now();
    requestAnimationFrame(paint);
  }
  if(studioOpened.value) onMounted(loadStudio);
  else {
    root.style.display="none";
    document.body.classList.remove("is-loading");
    const stop=watch(project,id=>{
      if(!id) {stop(); loadStudio();}
    });
  }
  return studioOpened;
};
