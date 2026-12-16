// Copia dist/index.html in dist/404.html: su GitHub Pages permette di ricaricare route come /archivio.
import { copyFileSync } from 'node:fs';

copyFileSync('dist/index.html', 'dist/404.html');
console.log('Creato dist/404.html');
