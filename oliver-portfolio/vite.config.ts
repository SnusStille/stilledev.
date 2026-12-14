import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import glsl from "vite-plugin-glsl";

// Include the landing renderer's actual loading shader. Resolve Hydra's
// compile-time includes here so Labs never has to boot the landing engine.
const sources = readFileSync(new URL("../assets/shaders/compiled.vs", import.meta.url), "utf8").split("{@}");
function shader(name:string):string {
  const index=sources.indexOf(name);
  if (index<0 || !sources[index+1]) throw new Error("Missing studio shader "+name);
  return sources[index+1]!;
}
const loader=shader("LoaderBGShader.glsl").split("#!SHADER: Fragment")[1]!
  .replace(/#require\(([^)]+)\)/g, (_,name:string)=>shader(name))
  .replace(/#test Device.mobile[\s\S]*?#endtest/g, "")
  .replace(/#test !Device.mobile|#endtest/g, "");

export default defineConfig({
  define: { __LANDING_LOADER__:JSON.stringify(loader) },
  base: "/oliver-profile/",
  plugins: [
    vue(),
    {
      name:"studio-estimates",
      generateBundle() {
        this.emitFile({ type:"asset", fileName:"studio/pricing.js",
          source:readFileSync(new URL("../lib/studio-pricing.mjs",import.meta.url),"utf8") });
      },
      configureServer(server) {
        server.middlewares.use((request,response,next)=>{
          if(request.url?.split("?")[0]!=="/oliver-profile/studio/pricing.js") return next();
          response.setHeader("Content-Type","text/javascript");
          response.end(readFileSync(new URL("../lib/studio-pricing.mjs",import.meta.url)));
        });
      }
    },
    glsl({
      include: ["**/*.glsl", "**/*.vert", "**/*.frag"],
      defaultExtension: "glsl",
      warnDuplicatedImports: false,
    }),
  ],
  server: {
    port: 5174,
    strictPort: true,
    host: true,
    // Preview deployments proxy the dev server from another origin; without
    // this Vite answers 403 and the page cannot be reviewed.
    allowedHosts: true,
  },
  resolve: {
    extensions: [".js", ".jsx", ".ts", ".tsx", ".json", ".ogg", ".wav", ".glsl", ".ktx2"],
  },
  assetsInclude: ["**/*.svg", "**/*.gltf", "**/*.glb", "**/*.png", "**/*.jpg", "**/*.ktx2"],
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `@use "/src/assets/styles/mixins.scss";`,
      },
    },
  },
  build: {
    outDir: "./dist",
    sourcemap: false,
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        inlineDynamicImports: false,
        assetFileNames: "assets/[hash].[ext]",
        entryFileNames: "chunks/[name]-[hash].js",
        chunkFileNames: "chunks/[hash].js",
      },
    },
  },
});
