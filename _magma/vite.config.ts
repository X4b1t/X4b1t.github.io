import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [
    {
      name: "telegram",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          return html.replace(
            "<!--telegram-->",
            mode === "live"
              ? '<script src="https://telegram.org/js/telegram-web-app.js?65"></script>'
              : `<script>if(location.hash.includes('tgWebAppVersion')){document.write('<script src="https://telegram.org/js/telegram-web-app.js?65"><\\/script>')}</script>`,
          );
        },
      },
    },
  ],
}));
