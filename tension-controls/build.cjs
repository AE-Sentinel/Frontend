const path = require('node:path');
const esbuild = require('esbuild');
for (const [entry, output] of [['entry.js', 'tension-controls-v2.js'], ['mock-entry.js', 'mock-controls.js']]) {
  esbuild.buildSync({
    entryPoints: [path.join(__dirname, entry)], bundle: true, minify: true,
    format: 'iife', platform: 'browser', target: 'es2020',
    outfile: path.join(__dirname, 'dist', output),
    define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'eof',
  });
}
