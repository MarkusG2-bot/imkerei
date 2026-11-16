// Kleiner lokaler Webserver für die Imkerei-App (keine Abhängigkeiten).
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 5180;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }   // kaputte %-Folge: kein Absturz
  if (rel.includes('\0')) { res.writeHead(400).end(); return; }                                         // %00: readFile würde werfen
  const datei = path.join(__dirname, rel === '/' ? 'index.html' : rel);
  // nur Dateien in diesem Ordner: mit path.sep, sonst ginge auch ein Nachbarordner mit gleichem Namensanfang (…\Imkerei-doku)
  if (!datei.startsWith(__dirname + path.sep)) { res.writeHead(403).end(); return; }
  try {
    fs.readFile(datei, (err, inhalt) => {
      if (err) { res.writeHead(404).end('Nicht gefunden'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(datei)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(inhalt);
    });
  } catch { res.writeHead(400).end(); }                                                                  // sonstiger Fehler beim Öffnen: kein Absturz
}).listen(PORT, '127.0.0.1', () => console.log(`Imkerei läuft: http://localhost:${PORT}`));
