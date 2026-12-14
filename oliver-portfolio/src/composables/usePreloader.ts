import { ref, onMounted } from "vue";
import { resources } from "../utils/resources";
import { landingShader } from "./landingShader";

export const preloaderVisible = ref(true);

export const usePreloader = () => {
  const root=document.querySelector<HTMLElement>(".preloader")!;
  const digits=root.querySelector("span")!, matrix=root.querySelector("pre")!;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const effect=reduced ? undefined : landingShader(root.querySelector("canvas")!);
  const start=performance.now();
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
  onMounted(()=>{
    resources.on("progress",value=>{target=Math.max(target,Math.min(1,.25+value*.75))});
    tick=performance.now();
    requestAnimationFrame(paint);
  });
};
