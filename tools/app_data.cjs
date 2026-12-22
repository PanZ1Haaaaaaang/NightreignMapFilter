// 生成和验证脚本共用页面上的数据与索引规则，无需维护另一套点位顺序。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
for (const file of ['assets/data/slots.js', 'assets/data/seed-index.js', 'data.js']) {
    const code = fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
    vm.runInContext(code, context, { filename: file });
}

module.exports = vm.runInContext(`({
    MAPS, NIGHTLORDS, POIS_BY_MAP, TYPE_INFO, MAP_IMAGES, SEEDS, getFilteredSeeds, MENU_ICON_TYPES
})`, context);
