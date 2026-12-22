// 用完整 JSON 作独立参照，运行页面实际加载的索引与筛选函数。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const ctx = vm.createContext({});
for (const file of ['assets/data/slots.js', 'assets/data/seed-index.js', 'data.js']) {
    vm.runInContext(read(file), ctx, { filename: file });
}
const { MAPS, NIGHTLORDS, POIS_BY_MAP, TYPE_INFO, MAP_IMAGES, SEEDS, getFilteredSeeds } =
    vm.runInContext('({ MAPS, NIGHTLORDS, POIS_BY_MAP, TYPE_INFO, MAP_IMAGES, SEEDS, getFilteredSeeds })', ctx);
const original = Object.values(JSON.parse(read('dataset/dataset.json')).poiDatabase.seeds);
const ids = rows => Array.from(rows, r => r.seedNumber);
const checkFile = file => assert.ok(fs.existsSync(path.join(root, file)), '文件缺失 ' + file);
assert.equal(original.length, 520);
assert.deepEqual(ids(SEEDS), ids(original), '种子编号、顺序或数量有误');
assert.deepEqual(ids(getFilteredSeeds('Unknown')), ids(original));

let points = 0;
let pointFilters = 0;
for (const [i, raw] of original.entries()) {
    const { seedNumber, nightlord, mapType, pois } = raw;
    const seed = SEEDS[i];
    assert.equal(seed.nightlord, nightlord);
    assert.equal(seed.mapType, mapType);
    assert.ok(NIGHTLORDS.includes(nightlord) && MAPS.includes(mapType));
    checkFile('assets/pattern-zh-CN/' + String(seedNumber).padStart(3, '0') + '.jpg');
    const slots = POIS_BY_MAP[mapType];
    const states = {};
    for (const { id } of slots) {
        const type = pois[id]?.type ?? null;
        assert.equal(seed.types[id - 1] ?? null, type, `种子 ${seedNumber} 点位 ${id}`);
        states[id] = type ?? 'empty';
    }
    for (const point of Object.values(pois)) {
        const slot = slots.find(item => item.id === point.id);
        assert.ok(slot?.options.includes(point.type), `种子 ${seedNumber} 点位或候选缺失 ${point.id}`);
        points++;
    }
    assert.deepEqual(ids(getFilteredSeeds(nightlord, mapType, states)), [seedNumber], '完整点位未能唯一定位');
}

for (const map of [null, ...MAPS]) {
    const group = original.filter(s => !map || s.mapType === map);
    for (const boss of [null, ...NIGHTLORDS.filter(n => n !== 'Unknown')]) {
        const expected = group.filter(s => !boss || s.nightlord === boss);
        assert.deepEqual(ids(getFilteredSeeds(boss, map)), ids(expected), `${boss} / ${map}`);
    }
    if (!map) continue;
    checkFile(MAP_IMAGES[map]);
    for (const { id, options } of POIS_BY_MAP[map]) {
        for (const type of ['dot', 'empty', 'unknown', ...options]) {
            if (TYPE_INFO[type]) checkFile(TYPE_INFO[type].icon);
            else assert.ok(['dot', 'empty', 'unknown'].includes(type), '未知类型 ' + type);
            const expected = group.filter(s => {
                const point = s.pois[id];
                if (type === 'dot') return true;
                if (type === 'empty' || type === 'unknown') return !point;
                return point?.type === type;
            });
            assert.deepEqual(ids(getFilteredSeeds(null, map, { [id]: type })), ids(expected),
                `${map} 点位 ${id} 选项 ${type}`);
            pointFilters++;
        }
    }
    console.log(`${map}：${POIS_BY_MAP[map].length} 个点位，${group.length} 个种子`);
}
console.log(`通过：${SEEDS.length} 个种子均可唯一定位，${points} 条点位记录，${pointFilters} 种单点筛选`);
