import { lanterns } from "./contact/lanterns";
import { fin, pass } from "./contact/visitor";
import { musicTracks } from "../../features/sounds/definitions/music";
import { schooner, meteor } from "./contact/schooner";
import { post } from "./post";
import { exposure, updateDay, endDay } from "./daylight";
import { architecture } from "./architecture";
import { climate, sky, air } from "./climate";
// The west coast seen from the studio, scanner and harbour. Reuse the two
// existing render passes. No extra framebuffer, lighting pass or frame loop.
import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { armillary } from "./lab/armillary";
import { scene } from "../core/scene";
import { renderTarget } from "../core/renderTarget";
import { sceneWeights } from "../../animations/scenes";
import { threeSizes } from "../utils/sizes";
import fragmentShader from "../shaders/sound/fragment.glsl";

const pointer = new Vector2();
const uniforms = {
  uSun: { value: sky.clone() }, uAir: { value: air.clone() },
  uCursor: { value: new Vector2() },
  uClock: { value: 0 }, uFin: fin, uKick: {value:0},
  uBeacon: { value: 0 }, uMeteor: meteor,
  uHarbour: { value: 0 },
  uRatio: { value: 1 },
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const move = (e: PointerEvent) => {
  if (reduced.matches || document.hidden || e.pointerType !== "mouse") return;
  pointer.set(e.clientX / innerWidth - .5, .5 - e.clientY / innerHeight);
};
const planes: Mesh<PlaneGeometry, ShaderMaterial>[] = [];
function init() {
  armillary.init();
  schooner.init();
  lanterns.init();
  climate.init();
  endDay();
  uniforms.uSun.value.copy(sky);
  uniforms.uAir.value.copy(air);
  window.addEventListener("pointermove", move, { passive: true });
  for (const target of [scene.instance, renderTarget.scene]) {
    const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms,
      defines: { SCANNER: target === renderTarget.scene ? 1 : 0 },
      vertexShader: `varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=vec4(position.xy, .999, 1.); }`,
      fragmentShader,
    }));
    mesh.renderOrder = -2000;
    mesh.frustumCulled = false;
    planes.push(mesh);
    target.add(mesh);
  }
}
// International Morse timing, one dot per 180 ms. The harbour light signs STILLE.
const callsign = ["...", "-", "..", ".-..", ".-..", "."]
  .map(letter=>[...letter].map(c=>c==="."?"1":"111").join("0")).join("000")+"0000000";
function tick(time: number) {
  updateDay();
  pass(time,!reduced.matches && sceneWeights.contact>.91);
  const track=musicTracks.luci;
  const seconds=!reduced.matches && track.playing()?Number(track.seek()):0;
  uniforms.uKick.value=seconds>0?Math.exp(-5*((seconds*2.4)%2)):0;
  uniforms.uBeacon.value = reduced.matches ? 1 : Number(callsign[Math.floor(time/.18)%callsign.length]);
  architecture.tick();
  post.tick(time);
  schooner.tick(time);
  lanterns.tick(time,sceneWeights.contact,meteor.value,reduced.matches);
  uniforms.uSun.value.copy(exposure);
  uniforms.uAir.value.lerp(air,.018);
  armillary.tick(time, sceneWeights.about, threeSizes.pixelRatio);
  uniforms.uClock.value = reduced.matches ? 1 : time;
  uniforms.uRatio.value = threeSizes.width / Math.max(1, threeSizes.height);
  uniforms.uHarbour.value = sceneWeights.contact;
  if (!reduced.matches) uniforms.uCursor.value.lerp(pointer, .045);
  else uniforms.uCursor.value.set(0,0);
}
function destroy() {
  armillary.destroy();
  schooner.destroy();
  lanterns.destroy();
  climate.destroy();
  endDay();
  window.removeEventListener("pointermove", move);
  for (const mesh of planes.splice(0)) {
    mesh.removeFromParent();
    mesh.material.dispose();
    mesh.geometry.dispose();
  }
}
export const soundscape = { init, tick, destroy };
