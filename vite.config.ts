import { defineConfig, type Plugin } from "vite";

const GOATCOUNTER_PIXEL =
  '    <img class="counter" src="https://gloriousworks.goatcounter.com/count?p=%2Funtil%2F&amp;t=Until" alt="" width="1" height="1" aria-hidden="true" fetchpriority="low" />\n';

function productionCounter(): Plugin {
  return {
    name: "glorious-works-counter",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace("  </body>", `${GOATCOUNTER_PIXEL}  </body>`);
    },
  };
}

export default defineConfig({
  base: "/until/",
  build: {
    outDir: "out",
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
  },
  plugins: [productionCounter()],
});
