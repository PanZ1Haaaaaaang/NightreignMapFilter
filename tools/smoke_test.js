// 使用真实 Chrome 检查入口、缓存、切图竞态和点位操作。无需启动外部服务。
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');

async function smoke({ send, evaluate, navigate, resize, server }) {
    const hits = [];
    server.on('request', req => hits.push(req.url));
    const count = () => evaluate(() => document.querySelectorAll('.seed-item').length);
    const click = selector => evaluate(s => {
        const element = document.querySelector(s);
        if (!element || !element.getClientRects().length || element.disabled) throw Error('不可点击 ' + s);
        element.click();
    }, selector);
    const waitFor = async (fn, ...args) => {
        for (let i = 0; i < 100; i++) {
            if (await evaluate(fn, ...args)) return;
            await delay(40);
        }
        throw Error('等待超时 ' + fn + ' ' + args);
    };
    const image = (id, ext = 'avif') => waitFor((filename) => {
        const img = document.getElementById('seed-image');
        const href = document.getElementById('seed-image-container').href;
        return img.offsetWidth && img.complete && img.naturalWidth && img.currentSrc.endsWith(filename)
            && href.endsWith(filename.replace('.avif', '.jpg')) && document.getElementById('image-status').hidden;
    }, '/' + String(id).padStart(3, '0') + '.' + ext);
    const base = name => waitFor(map => {
        const img = document.getElementById('poi-image');
        return img.offsetWidth && img.naturalWidth && img.currentSrc.endsWith('/' + map + '-POI.avif');
    }, name);
    const mark = async (id, type) => {
        await click(`.point[data-id="${id}"]`);
        await click(`.context-menu-item[data-type="${type}"]`);
    };
    const block = (...patterns) => send('Network.setBlockedURLs', { urls: ['https://*', ...patterns] });
    const key = key => send('Input.dispatchKeyEvent', { type: 'keyDown', key });
    const fit = () => evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('main button')].every(b => b.scrollWidth <= b.clientWidth + 1));

    await send('Page.addScriptToEvaluateOnNewDocument', { source: `
        window.testErrors = [];
        window.addEventListener('error', e => testErrors.push(e.message));
        window.addEventListener('unhandledrejection', e => testErrors.push(String(e.reason)));
    ` });
    await resize(1440, 900);
    await navigate();
    assert.ok(await fit());
    assert.equal(await count(), 520);
    assert.ok(!hits.some(path => /dataset\.json|\/previews\/|pattern-zh-CN|\/images\/|\/construct\//.test(path)));
    assert.ok(await evaluate(() => document.querySelectorAll('.nightlord-btn').length === 10 &&
        document.querySelectorAll('.map-btn').length === 6 && document.querySelector('#toggle-poi-filter-btn').disabled));

    await click('[data-nightlord="Harmonia"]');
    assert.equal(await count(), 60);
    await image(1080);
    await key('ArrowRight');
    await image(1081);
    await click('#previous-seed');
    await image(1080);
    assert.equal(hits.filter(path => path.includes('/1080.avif')).length, 1);
    assert.ok(!hits.some(path => /-POI\.|\.jpg/.test(path)), '产生多余的原图或底图请求');

    const start = hits.length;
    await evaluate(() => {
        for (let i = 0; i < 10; i++) {
            document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        }
    });
    await image(1090);
    assert.equal(hits.slice(start).filter(p => p.includes('/seeds/')).length, 1, '连续按键加载了中间图片');
    await click('#help-btn');
    await key('ArrowRight');
    await image(1090);
    await click('#close-help');
    await click('#action-repo');
    assert.ok(await evaluate(() => !document.querySelector('#repo-popover').hidden));
    await key('Escape');

    await click('[data-map="Hollow"]');
    assert.equal(await count(), 20);
    await image(1115);
    await click('#toggle-poi-filter-btn');
    await base('Hollow');
    assert.equal(await evaluate(() => document.querySelectorAll('.point').length), 12);
    await mark(1, 'empty');
    assert.equal(await count(), 0);
    assert.ok(await evaluate(() => !document.querySelector('#no-results').hidden));
    await mark(1, 'dot');
    assert.equal(await count(), 20);
    for (const [i, type] of ['cathedral_52400', 'ruin_34104', 'cathedral_52460', 'ruin_34100', 'city_53580'].entries()) {
        await mark(i + 1, type);
        assert.equal(await count(), [12, 9, 5, 3, 1][i]);
    }
    await image(1115);
    await click('#toggle-poi-filter-btn');
    await base('Hollow');
    assert.equal(await evaluate(() => document.querySelectorAll('.point img').length), 5);
    await evaluate(() => document.querySelector('.point').dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    ));
    assert.equal(await evaluate(() => document.querySelectorAll('.point img').length), 4);
    await click('#clear-poi-btn');
    assert.equal(await count(), 20);
    assert.equal(hits.filter(p => p.includes('Hollow-POI')).length, 1);

    await click('[data-nightlord="Harmonia"]');
    assert.equal(await count(), 80);
    await click('[data-map="Default"]');
    await base('Default');
    assert.equal(await count(), 240);
    await resize(390, 844);
    await delay(100);
    const menuStart = hits.length;
    await click('.point[data-id="13"]');
    await waitFor(() => [...document.querySelectorAll('#poi-context-menu img')].every(img =>
        img.naturalHeight === 25 * img.naturalWidth && img.naturalWidth > 0));
    assert.equal(hits.slice(menuStart).filter(p => p.includes('/previews/')).length, 1, '大菜单请求数异常');
    assert.ok(await evaluate(() => {
        const menu = document.querySelector('#poi-context-menu');
        const rect = menu.getBoundingClientRect();
        return menu.children.length === 26 && rect.width && rect.left >= 0 && rect.right <= innerWidth
            && rect.top >= 0 && rect.bottom <= innerHeight && menu.scrollWidth === menu.clientWidth;
    }), '窄屏的 25 个候选和空点位未正确显示');
    await key('Escape');
    assert.ok(await evaluate(() => document.querySelector('#poi-context-menu').hidden));
    await mark(1, 'church');
    assert.ok(await count() < 240);
    await click('#reset-map-btn');
    assert.equal(await count(), 520);
    for (const width of [320, 375, 390, 768, 940, 1280]) {
        await resize(width, 844);
        assert.ok(await fit(), `${width}px 下出现横向溢出`);
    }

    await block('*/seeds/000.avif');
    await click('.seed-item');
    await image(0, 'jpg');
    await block('*/seeds/001.avif', '*/pattern-zh-CN/001.jpg');
    await click('#next-seed');
    await waitFor(() => !!document.getElementById('retry-btn').offsetWidth);
    await block();
    await click('#retry-btn');
    await image(1);

    // 上一轮被取消的解码不能重试原图、清掉新图或覆盖重置状态。
    await evaluate(() => {
        const buttons = document.querySelectorAll('.seed-item');
        for (const i of [2, 3, 4, 5]) buttons[i].click();
    });
    await image(5);
    assert.ok(!hits.some(p => /\/00[2-5]\.jpg/.test(p)));
    await click('#next-seed');
    await click('#reset-map-btn');
    assert.ok(await evaluate(() => !document.getElementById('selection-overlay').hidden &&
        document.getElementById('seed-image-container').hidden && document.getElementById('image-status').hidden));
    assert.deepEqual(await evaluate(() => window.testErrors), []);
    console.log('通过：首次加载、地图缓存、方向键、兴趣点、窄屏、原图回退、重试与快速切图');
}

import('./browser.mjs').then(({ withBrowser }) => withBrowser(smoke)).catch(error => {
    console.error(error);
    process.exitCode = 1;
});
