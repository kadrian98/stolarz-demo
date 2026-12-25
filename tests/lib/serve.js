// Strona z repozytorium pod adresem http://app.test/ z tymi samymi nagłówkami
// bezpieczeństwa (CSP itd.), które Cloudflare Pages bierze z pliku _headers.
// Dzięki temu test wykryje, że coś w aplikacji łamie te zasady.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..');
const CT = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', txt: 'text/plain' };

function headersFile() {
  const out = {};
  let on = false;
  for (const line of fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n')) {
    if (/^\S/.test(line) && !line.startsWith('#')) on = line.trim() === '/*';
    else if (on && /^\s+\S/.test(line)) { const i = line.indexOf(':'); out[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim(); }
  }
  return out;
}

async function serveApp(page) {
  const H = headersFile();
  if (!H['content-security-policy']) throw new Error('_headers: brak Content-Security-Policy');
  await page.route('http://app.test/**', (r) => {
    const rel = decodeURIComponent(new URL(r.request().url()).pathname).replace(/\/$/, '/index.html');
    const f = path.join(ROOT, rel);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ body: fs.readFileSync(f), contentType: CT[f.split('.').pop()] || 'application/octet-stream', headers: H });
  });
}
module.exports = { serveApp, ROOT, headersFile };
