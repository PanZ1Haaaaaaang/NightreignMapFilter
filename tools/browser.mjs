// Node 22+，无需 npm 依赖。仅连接本次启动的临时 Chrome，隔离用户资料与缓存。
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from '../server.js';

const chrome = process.env.CHROME_PATH || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync);

async function connect(profile, child) {
    const portFile = join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 150; i++) {
        if (child.exitCode !== null) throw Error('Chrome 提前退出');
        if (existsSync(portFile)) {
            const port = Number(readFileSync(portFile, 'utf8').split('\n')[0]);
            if (port) {
                const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
                const tab = tabs.find(t => t.type === 'page');
                if (tab) {
                    const ws = new WebSocket(tab.webSocketDebuggerUrl);
                    await once(ws, 'open');
                    return ws;
                }
            }
        }
        await delay(100);
    }
    throw Error('等待 Chrome 超时，可设置 CHROME_PATH');
}

function protocol(ws) {
    let id = 0;
    const pending = new Map();
    ws.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        const callback = pending.get(message.id);
        if (callback) {
            pending.delete(message.id);
            clearTimeout(callback.timer);
            if (message.error) callback.reject(Error(message.error.message));
            else callback.resolve(message.result);
        }
    });
    return (method, params = {}) => new Promise((resolve, reject) => {
        const key = ++id;
        const timer = setTimeout(() => {
            pending.delete(key);
            reject(Error(`Chrome 调用超时：${method}`));
        }, 60000);
        pending.set(key, { resolve, reject, timer });
        ws.send(JSON.stringify({ id: key, method, params }));
    });
}

export async function withBrowser(run) {
    if (!chrome || !existsSync(chrome)) throw Error('请设置 CHROME_PATH 指向 Chrome 或 Edge');
    const base = '/NightreignMapFilter/';
    const server = createServer(base);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}${base}`;
    const temp = resolve(tmpdir());
    const profile = mkdtempSync(join(temp, 'nightreign-map-test-'));
    const child = spawn(chrome, [
        '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
        '--disable-background-networking', '--disable-extensions', '--disable-sync',
        `--user-data-dir=${profile}`, 'about:blank'
    ], { stdio: 'ignore', windowsHide: true });
    let ws;
    try {
        ws = await connect(profile, child);
        const send = protocol(ws);
        await send('Network.enable');
        await send('Page.enable');
        // 屏蔽站外请求，避免计入真实访问量或受第三方网络状况影响。
        await send('Network.setBlockedURLs', { urls: ['https://*'] });
        const evaluate = async (fn, ...args) => {
            const { result, exceptionDetails } = await send('Runtime.evaluate', {
                expression: `(${fn})(...${JSON.stringify(args)})`,
                awaitPromise: true, returnByValue: true
            });
            if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
            return result.value;
        };
        const resize = (width, height) => send('Emulation.setDeviceMetricsOverride', {
            width, height, deviceScaleFactor: 1, mobile: width <= 600
        });
        const navigate = async (path = '') => {
            await send('Page.navigate', { url: url + path });
            for (let i = 0; i < 600; i++) {
                if (await evaluate(() => document.querySelectorAll('.seed-item').length === 520)) return;
                await delay(50);
            }
            throw Error('启动超时，未显示全部 520 个种子');
        };
        return await run({ send, evaluate, navigate, resize, url, server });
    } finally {
        if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ id: 0, method: 'Browser.close' }));
            ws.close();
        }
        if (child.exitCode === null) {
            await Promise.race([once(child, 'exit'), delay(2500, null, { ref: false })]);
            if (child.exitCode === null) child.kill();
        }
        server.close();
        server.closeAllConnections();
        if (dirname(profile) === temp && profile.startsWith(join(temp, 'nightreign-map-test-'))) {
            rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 });
        }
    }
}
