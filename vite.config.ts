import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The built site is a set of static pages (/about.html, /fr/, /ru/contact.html
// and so on). In dev there is only one index.html, so every page URL is served
// from it and the client picks the page from the address. The editor on the back
// of the home page is a real file in public/.
function pageUrls(): Plugin {
  return {
    name: 'page-urls',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (path !== '/python-editor.html' && /^\/((fr|ua|ru)\/)?([a-z-]+\.html)?$/.test(path)) req.url = '/index.html';
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), pageUrls()],
  build: {
    assetsInlineLimit: 0,
  },
});
