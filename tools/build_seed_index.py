"""从完整校对数据生成筛选器的小索引。只依赖 Python 标准库。"""
import argparse
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def render_index(seeds):
    if not seeds:
        raise ValueError('种子列表为空')
    names = sorted({point['type'] for seed in seeds.values() for point in seed['pois'].values()})
    codes = {name: index for index, name in enumerate(names, start=1)}
    lines = [
        '// 由 tools/build_seed_index.py 从 dataset/dataset.json 生成，请勿手改。',
        '// [种子编号, 夜王, 地图, 点位类型编号]。点位 id 从 1 开始，0 或尾部缺省表示空。',
        'const SEED_TYPES = ' + compact([None, *names]) + ';',
        'const SEED_ROWS = [',
    ]
    for key in sorted(seeds, key=int):
        seed = seeds[key]
        if key != str(seed['seedNumber']):
            raise ValueError(f'种子编号不一致：{key}')
        points = seed['pois']
        row = [0] * max(map(int, points), default=0)
        for slot, point in points.items():
            if slot != str(point['id']) or int(slot) < 1:
                raise ValueError(f'种子 {key} 的点位编号无效：{slot}')
            row[int(slot) - 1] = codes[point['type']]
        lines.append('  ' + compact([int(key), seed['nightlord'], seed['mapType'], row]) + ',')
    return '\n'.join([*lines, '];', ''])


def export_index(seeds, output, check=False):
    path = Path(output)
    content = render_index(seeds)
    if check:
        if not path.is_file() or path.read_text(encoding='utf-8') != content:
            raise SystemExit('种子索引缺失或过期，请运行 python tools/build_seed_index.py')
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding='utf-8')
    print(f'{path.name}  {len(seeds)} 个种子  {len(content.encode("utf-8"))} B (LF)')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dataset', type=Path, default=ROOT / 'dataset/dataset.json')
    parser.add_argument('--output', type=Path, default=ROOT / 'assets/data/seed-index.js')
    parser.add_argument('--check', action='store_true', help='只校验，不写文件')
    args = parser.parse_args()
    data = json.loads(args.dataset.read_text(encoding='utf-8'))
    export_index(data['poiDatabase']['seeds'], args.output, args.check)
