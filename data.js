const ICON_ASSETS = {
    church: 'assets/images/church.png',
    mage: 'assets/images/mage-tower.png',
    village: 'assets/images/village.png'
};
const ICON_SIZE = 38;
const CANVAS_SIZE = 900;

// slots.js 提供地图和点位选项。seed-index.js 只包含筛选所需的类型编号。
// 先按点位 id 解码一次，筛选时无需搜索坐标、解析完整校对数据或重复排序。
const SEEDS = SEED_ROWS.map(([seedNumber, nightlord, mapType, codes]) => ({
    seedNumber, nightlord, mapType,
    types: codes.map(code => SEED_TYPES[code])
}));

function matchesPoint(seed, point, state) {
    const type = seed.types[point.id - 1] ?? null;
    if (state === 'empty') return type === null;
    if (state === 'unknown' || state === 'other') return !point.options.includes(type);
    return type === state;
}

function getFilteredSeeds(nightlord, mapType, states = {}) {
    const marked = mapType
        ? POIS_BY_MAP[mapType].filter(point => states[point.id] && states[point.id] !== 'dot')
        : [];
    return SEEDS.filter(seed =>
        (!nightlord || nightlord === 'Unknown' || seed.nightlord === nightlord) &&
        (!mapType || seed.mapType === mapType) &&
        marked.every(point => matchesPoint(seed, point, states[point.id]))
    );
}
