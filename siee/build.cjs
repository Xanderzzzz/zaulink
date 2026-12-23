// Genera siee.html con el botón (bookmarklet) a partir de siee/zaulink-siee.js
// Uso: node siee/build.cjs   (necesita «terser»: npm i -D terser, o NODE_PATH con terser)
const fs = require('fs'), path = require('path');
const { minify } = require('terser');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, 'zaulink-siee.js'), 'utf8');
  const { code } = await minify(src, { compress: true, mangle: true, format: { comments: false } });
  const href = 'javascript:' + encodeURIComponent(code);
  const html = fs.readFileSync(path.join(__dirname, 'plantilla.html'), 'utf8').replace('__BOOKMARKLET__', href.replace(/"/g, '%22'));
  fs.writeFileSync(path.join(__dirname, '..', 'siee.html'), html);
  console.log('siee.html listo · botón de', href.length, 'caracteres');
})();
