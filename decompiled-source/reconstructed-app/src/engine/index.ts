/**
 * ActiveTheory WebGL & GPGPU Engine Architecture
 * Reconstructed, deobfuscated, and modularized for DDW-X
 *
 * Principal Systems:
 * - Hydra Zero-GC WebGL2 Engine & Scene Graph
 * - Antimatter GPGPU Particle Physics & Navier-Stokes Solver
 * - Draco 3D Geometry Loader & Texture Transcoder
 * - GLUI Spatial 3D UI & SDF Text System
 */

import "./core/Polyfills";
import "./core/HydraCore";
import "./ui/HydraUI";
import "./webgl/HydraWebGL";
import "./math/HydraMath";
import "./ui/GLUI";
import "./gpgpu/HydraGPGPU";
import "./webgl/Skinning";
import "./app/Container";
import "./app/Main";

export interface ActiveTheoryEngineConfig {
  env?: "production" | "development";
  canvasElement?: HTMLCanvasElement;
  enableDebug?: boolean;
}

/**
 * Initializes and boots the authentic ActiveTheory engine.
 * Ensures DOM Stage readiness, loads shaders and UIL configurations,
 * and starts the main RAF loop.
 */
export async function initActiveTheoryEngine(
  config: ActiveTheoryEngineConfig = {},
): Promise<void> {
  if (typeof window === "undefined") return;

  // Set global environment state required by ActiveTheory runtime
  (window as any)._ENV_ = config.env || "production";
  (window as any)._CMS_ = "%CMS%";
  (window as any)._UNSUPPORTED_PAGE_ = "unsupported.html";
  (window as any)._CACHE_ = "1780406240914";
  (window as any).UIL_STATIC_PATH = "assets/data/uil.1780406240914.json";

  console.log("[ActiveTheoryEngine] Initializing native WebGL/GPGPU engine...");

  return new Promise((resolve) => {
    const checkInit = () => {
      if ((window as any).Hydra && (window as any).Container) {
        try {
          console.log(
            "[ActiveTheoryEngine] Hydra runtime active. Booting Container...",
          );
          (window as any).Main?.();
          resolve();
        } catch (err) {
          console.warn("[ActiveTheoryEngine] Main bootstrap deferred:", err);
          resolve();
        }
      } else {
        setTimeout(checkInit, 50);
      }
    };
    checkInit();
  });
}

export default {
  initActiveTheoryEngine,
};
