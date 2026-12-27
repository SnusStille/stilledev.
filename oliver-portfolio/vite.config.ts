import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import glsl from "vite-plugin-glsl";

export default defineConfig({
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
