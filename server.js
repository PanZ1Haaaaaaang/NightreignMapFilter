#!/usr/bin/env node
// 仅用于本地静态预览。线上缓存与压缩策略由静态托管服务决定。
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createGzip } = require('node:zlib');
const { pipeline } = require('node:stream');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml'
};

function createServer(base = '/') {
    return http.createServer((req, res) => {
        const fail = status => res.writeHead(status).end();
        if (!['GET', 'HEAD'].includes(req.method)) return fail(405);

        let pathname;
        try {
            pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        } catch {
            return fail(400);
        }
        if (!pathname.startsWith(base)) return fail(404);
        const file = pathname.slice(base.length) || 'index.html';
        if (/[\\:\0]/.test(file) || file.split('/').some(part => !part || part.startsWith('.'))) {
            return fail(404);
        }
        const mime = MIME_TYPES[path.extname(file).toLowerCase()];
        if (!mime) return fail(404);
        const fullPath = path.join(__dirname, file);
        fs.stat(fullPath, (err, stat) => {
            if (err || !stat.isFile()) return fail(404);
            const etag = `W/"${stat.size}-${stat.mtimeMs}"`;
            const compressible = !mime.startsWith('image/') || mime === 'image/svg+xml';
            res.setHeader('Content-Type', mime);
            res.setHeader('ETag', etag);
            res.setHeader('Cache-Control', mime.startsWith('image/') ? 'public, max-age=600' : 'no-cache');
            if (compressible) res.setHeader('Vary', 'Accept-Encoding');
            if (req.headers['if-none-match'] === etag) return res.writeHead(304).end();

            const gzip = compressible && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
            if (gzip) res.setHeader('Content-Encoding', 'gzip');
            else res.setHeader('Content-Length', stat.size);
            if (req.method === 'HEAD') return res.end();
            // 客户端快速切图时同时停止读取旧文件。
            const source = fs.createReadStream(fullPath);
            pipeline(source, ...(gzip ? [createGzip()] : []), res, error => {
                if (error && error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(error);
            });
        });
    });
}

module.exports = { createServer };

if (require.main === module) {
    const port = Number(process.env.PORT || 8000);
    const server = createServer();
    server.listen(port, 'localhost', () => {
        console.log(`地图筛选器 http://localhost:${server.address().port}/`);
        console.log(`点位校对 http://localhost:${server.address().port}/extraction.html`);
    });
    process.on('SIGINT', () => server.close());
}
