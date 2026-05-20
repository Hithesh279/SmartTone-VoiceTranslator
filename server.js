/* ==========================================================================
   SMARTTONE LOCAL SERVER - STATIC FILE DISPATCHER
   ========================================================================== */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
    // 1. API TTS Proxy Endpoint to bypass browser CORS / 403 blocks for local development
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;
    
    if (pathname === '/api/tts') {
        const text = parsedUrl.searchParams.get('text');
        const lang = parsedUrl.searchParams.get('lang');
        
        if (!text || !lang) {
            res.writeHead(400, { 'Content-Type': 'text/plain' });
            res.end('Missing text or lang query parameters.');
            return;
        }
        
        const googleTtsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${lang}&client=tw-ob`;
        
        const options = {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        };
        
        https.get(googleTtsUrl, options, (googleRes) => {
            res.writeHead(googleRes.statusCode, {
                'Content-Type': googleRes.headers['content-type'] || 'audio/mpeg',
                'Cache-Control': 'public, max-age=86400',
                'Access-Control-Allow-Origin': '*'
            });
            googleRes.pipe(res);
        }).on('error', (err) => {
            console.error('TTS Proxy Error:', err);
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('TTS Proxy Failed to fetch audio.');
        });
        return;
    }

    // Clean query parameters and resolve path for static files
    let filePath = '.' + req.url.split('?')[0];
    if (filePath === './') {
        filePath = './index.html';
    }

    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 File Not Found</h1><p>SmartTone Server could not locate the requested resource.</p>', 'utf-8');
            } else {
                res.writeHead(500);
                res.end(`Server Error: ${error.code} ..\n`);
            }
        } else {
            res.writeHead(200, { 
                'Content-Type': contentType,
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(content, 'utf-8');
        }
    });
});

// Helper to look up local Wi-Fi / Ethernet IPv4 addresses
function getLocalIPAddresses() {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            // Keep IPv4, bypass loopback addresses
            if (iface.family === 'IPv4' && !iface.internal) {
                addresses.push(iface.address);
            }
        }
    }
    return addresses;
}

server.listen(PORT, () => {
    console.clear();
    console.log('\x1b[35m%s\x1b[0m', ' =======================================================');
    console.log('\x1b[36m%s\x1b[0m', '   ✨ SMARTTONE AI VOICE TRANSLATOR - DEVELOPMENT SERVER ✨');
    console.log('\x1b[35m%s\x1b[0m', ' =======================================================');
    console.log(`\n 🚀 Local URL:    \x1b[32mhttp://localhost:${PORT}\x1b[0m`);
    
    const localIPs = getLocalIPAddresses();
    if (localIPs.length > 0) {
        console.log(' 📱 Network URLs (Open on your phone to test voice recognition):');
        localIPs.forEach(ip => {
            console.log(`                \x1b[32mhttp://${ip}:${PORT}\x1b[0m`);
        });
    }
    
    console.log('\n \x1b[33m%s\x1b[0m', ' Press [Ctrl + C] to shutdown the server.');
    console.log('\x1b[35m%s\x1b[0m', ' -------------------------------------------------------');
});
