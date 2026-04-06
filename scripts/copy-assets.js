const fs = require('fs');
fs.mkdirSync('dist/renderer', { recursive: true });
fs.copyFileSync('src/renderer/index.html', 'dist/renderer/index.html');
fs.copyFileSync('src/renderer/overlay.html', 'dist/renderer/overlay.html');
fs.copyFileSync('src/renderer/styles.css', 'dist/renderer/styles.css');