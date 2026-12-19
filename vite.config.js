import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const language = new URL('./node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', import.meta.url);
const languageFile = 'ocr/eng.traineddata.gz';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'rank-ocr-language-data',
    configureServer(server) {
      server.middlewares.use(`/${languageFile}`, (_request, response) => {
        response.setHeader('Content-Type', 'application/gzip');
        response.end(readFileSync(language));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: languageFile, source: readFileSync(language) });
      for (const [name, path] of [
        ['tesseract-license', './node_modules/tesseract.js/LICENSE.md'],
        ['tesseract-core-license', './node_modules/tesseract.js-core/LICENSE'],
      ]) {
        this.emitFile({ type: 'asset', fileName: `ocr/${name}.txt`, source: readFileSync(new URL(path, import.meta.url)) });
      }
    },
  }],
});
