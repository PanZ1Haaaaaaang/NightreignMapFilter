// 例：node tools/measure_load.mjs --runs=3 --mbps=10 --latency=80 --width=1440 --poi
import { parseArgs } from 'node:util';
import { withBrowser } from './browser.mjs';

const { values } = parseArgs({ options: {
    runs: { type: 'string', default: '3' },
    mbps: { type: 'string', default: '10' },
    latency: { type: 'string', default: '80' },
    width: { type: 'string', default: '1440' },
    cpu: { type: 'string', default: '1' },
    poi: { type: 'boolean', default: false }
} });
const { poi } = values;
const { runs, mbps, latency, width, cpu } = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, Number(v)])
);
if (!Number.isInteger(runs) || runs < 1 || !Number.isInteger(width) || ![mbps, latency, cpu].every(Number.isFinite)
    || mbps <= 0 || latency < 0 || width < 320 || cpu < 1) throw Error('请检查测试参数');

function markReady() {
    performance.setResourceTimingBufferSize(1000);
    function check() {
        if (document.getElementsByClassName('seed-item').length === 520
            && !document.getElementById('loading-section')?.offsetHeight) {
            performance.mark('seeds-ready');
        } else {
            requestAnimationFrame(check);
        }
    }
    requestAnimationFrame(check);
}

async function startup() {
    const start = performance.now();
    while (document.readyState !== 'complete' || !performance.getEntriesByName('seeds-ready').length) {
        if (performance.now() - start > 50000) throw Error('页面初始化超时');
        await new Promise(resolve => setTimeout(resolve, 30));
    }
    // 等待最后一批资源进入 Resource Timing。
    await new Promise(resolve => setTimeout(resolve, 250));
    while (!performance.getEntriesByName('first-contentful-paint').length) {
        if (performance.now() - start > 3000) throw Error('未采集到 FCP');
        await new Promise(resolve => setTimeout(resolve, 50));
    }
    const entries = ['navigation', 'resource'].flatMap(type => performance.getEntriesByType(type))
        .filter(entry => entry.name.startsWith(location.origin) && entry.transferSize > 0);
    return {
        fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
        readyMs: Math.round(performance.getEntriesByName('seeds-ready')[0].startTime),
        lastResourceMs: Math.round(Math.max(...entries.map(r => r.responseEnd))),
        initialRequests: entries.length,
        initialBytes: entries.reduce((sum, r) => sum + r.encodedBodySize, 0),
        datasetRequests: entries.filter(r => r.name.includes('/dataset.json')).length,
        initialMaps: entries.filter(r => /-POI\.|\/pattern-zh-CN\/|\/previews\//.test(r.name)).length
    };
}

async function selectSeed(index) {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const start = performance.now();
    if (index === -1) document.querySelector('[data-nightlord="Harmonia"]').click();
    else document.querySelectorAll('.seed-item')[index].click();
    const items = document.querySelectorAll('.seed-item');
    if (items.length !== 60) throw Error('夜王筛选结果不符');
    const id = items[Math.max(index, 0)].textContent.trim().padStart(3, '0');
    for (;;) {
        await frame();
        if (performance.now() - start > 25000) throw Error('查看地图超时 ' + id);
        const img = document.getElementById('seed-image');
        if (img?.naturalWidth && img.complete && img.currentSrc.includes('/' + id + '.')
            && img.offsetWidth && getComputedStyle(img).opacity !== '0') {
            await img.decode();
            await frame();
            return {
                ms: Math.round(performance.now() - start),
                bytes: performance.getEntriesByType('resource')
                    .filter(r => r.startTime >= start && r.transferSize > 0 && r.initiatorType === 'img')
                    .reduce((total, r) => total + r.encodedBodySize, 0)
            };
        }
    }
}

async function measurePoints() {
    const click = selector => document.querySelector(selector).click();
    const measureImages = async (start, images) => {
        await Promise.all(images.map(img => img.decode()));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const resources = performance.getEntriesByType('resource')
            .filter(r => r.startTime >= start && r.transferSize > 0 && r.initiatorType === 'img');
        return {
            ms: Math.round(performance.now() - start),
            requests: resources.length,
            bytes: resources.reduce((sum, r) => sum + r.encodedBodySize, 0)
        };
    };
    // 1080 已在切图环节看过，选择默认地形后只需请求兴趣点底图。
    click('[data-map="Default"]');
    const start = performance.now();
    click('#toggle-poi-filter-btn');
    const base = await measureImages(start, [document.getElementById('poi-image')]);
    const menuStart = performance.now();
    click('.point[data-id="13"]');
    const images = [...document.querySelectorAll('#poi-context-menu img')];
    if (images.length !== 25) throw Error('点位 13 的候选已变更，请更新测速用例');
    const menu = await measureImages(menuStart, images);
    return {
        baseMs: base.ms, baseRequests: base.requests, baseBytes: base.bytes,
        menuMs: menu.ms, menuRequests: menu.requests, menuBytes: menu.bytes
    };
}

await withBrowser(async ({ send, evaluate, resize, navigate }) => {
    console.log((await send('Browser.getVersion')).product, { runs, mbps, latency, width, cpu, poi });
    await resize(width, width <= 600 ? 844 : 900);
    await send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await send('Network.emulateNetworkConditions', {
        offline: false, latency, downloadThroughput: mbps * 125000, uploadThroughput: mbps * 62500
    });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${markReady})()` });
    const rows = [];
    for (let i = 0; i < runs; i++) {
        await send('Network.clearBrowserCache');
        await navigate();
        const initial = await evaluate(startup);
        const first = await evaluate(selectSeed, -1);
        const next = await evaluate(selectSeed, 1);
        const back = await evaluate(selectSeed, 0);
        const row = { ...initial, firstMs: first.ms, firstBytes: first.bytes,
            nextMs: next.ms, nextBytes: next.bytes, backMs: back.ms, backBytes: back.bytes };
        if (poi) Object.assign(row, await evaluate(measurePoints));
        rows.push(row);
        console.log('run', i + 1, JSON.stringify(row));
    }
    const median = values => {
        const list = values.toSorted((a, b) => a - b);
        return (list[Math.floor(runs / 2)] + list[Math.ceil(runs / 2) - 1]) / 2;
    };
    console.log('median', JSON.stringify(Object.fromEntries(
        Object.keys(rows[0]).map(key => [key, median(rows.map(row => row[key]))])
    )));
});
