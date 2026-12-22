// 为网页生成轻量预览。原始 JPEG / PNG 始终保留，不参与覆盖。
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, existsSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';

const { values: args } = parseArgs({ options: {
    check: { type: 'boolean' },
    jobs: { type: 'string', default: String(Math.min(3, Math.ceil(availableParallelism() / 4))) }
} });
const concurrency = Number(args.jobs);
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) throw Error('--jobs 取值为 1～8');

const root = fileURLToPath(new URL('../assets/', import.meta.url));
const output = join(root, 'previews');
const manifest = fileURLToPath(new URL('preview-hashes.json', import.meta.url));
const previous = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {};
const encode = promisify(execFile);
const avif = ['-c:v', 'libaom-av1', '-still-picture', '1', '-cpu-used', '6', '-threads', '2'];
const groups = [
    // 地名和小字边缘保留 4:4:4 色度，点击预览仍打开 2048 px 原图。
    ['seeds', 'pattern-zh-CN', /^\d+\.jpg$/, 'avif', [
        '-vf', 'scale=1280:1280:flags=lanczos:out_range=tv,format=yuv444p', ...avif, '-crf', '34'
    ]],
    ['maps', 'images', /-POI\.png$/, 'avif', ['-vf', 'format=yuv420p', ...avif, '-crf', '36']],
    ['icons', 'icons/construct', /\.png$/, 'webp', [
        '-vf', 'scale=96:96:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba',
        '-c:v', 'libwebp', '-quality', '88', '-compression_level', '5', '-threads', '1'
    ]]
];
const tasks = groups.flatMap(([group, dir, match, ext, options]) =>
    readdirSync(join(root, dir)).filter(file => match.test(file)).sort().map(file => ({
        group, options, input: join(root, dir, file), key: `${group}/${parse(file).name}.${ext}`
    }))
);
const jobs = tasks.values();
const hashes = {};
const summary = {};
let done = 0;
const digest = (file, options = []) => createHash('sha256').update(JSON.stringify(options))
    .update(readFileSync(file)).digest('hex').slice(0, 20);

async function worker() {
    for (const { group, input, key, options } of jobs) {
        const target = join(output, key);
        const sourceHash = digest(input, options);
        let targetHash = existsSync(target) && digest(target);
        const stats = summary[group] ??= { count: 0, rebuilt: 0, sourceBytes: 0, previewBytes: 0 };
        if (!targetHash || previous[key] !== `${sourceHash}:${targetHash}`) {
            if (args.check) throw Error(`预览缺失、已变动或过期：${key}，请运行 node tools/build_previews.mjs`);
            mkdirSync(dirname(target), { recursive: true });
            const temporary = join(dirname(target), `.tmp-${process.pid}-${parse(target).base}`);
            await encode('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-threads', '1', '-i', input,
                '-map_metadata', '-1', '-frames:v', '1', ...options, temporary], { windowsHide: true });
            renameSync(temporary, target);
            targetHash = digest(target);
            stats.rebuilt++;
        }
        hashes[key] = `${sourceHash}:${targetHash}`;
        stats.count++;
        stats.sourceBytes += statSync(input).size;
        stats.previewBytes += statSync(target).size;
        if (++done % 50 === 0 && !args.check) console.log(`已处理 ${done}/${tasks.length}`);
    }
}

await Promise.all(Array.from({ length: concurrency }, worker));
for (const [group] of groups) {
    if (!summary[group]) throw Error('找不到原图：' + group);
    const obsolete = readdirSync(join(output, group)).filter(file => !hashes[`${group}/${file}`]);
    if (obsolete.length) throw Error(`请检查多余预览 ${group}：${obsolete.join(', ')}`);
}
const next = JSON.stringify(hashes, Object.keys(hashes).sort(), 2) + '\n';
if (args.check) {
    if (Object.keys(previous).length !== tasks.length) throw Error('预览清单中有过期条目');
} else {
    writeFileSync(manifest, next);
}
console.table(summary);
