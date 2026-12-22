# 数据与地图维护

## 日常开发

静态站点可以直接运行 `node server.js`，在 [本地主页](http://localhost:8000/) 检查筛选结果。现有检出已包含所有网页资源，只有重新生成数据或图片时才需要源资料或编码工具。

数据基线为《地图种子信息》0.3。520 个种子的编号分为 0 至 319、1000 至 1199。源目录包含 `MAP_PATTERN.csv`、`CONSTRUCT.csv`、`坐标.csv`、`素材/` 和 `输出/JPEG/`。以下命令在仓库根目录运行，`$source` 替换成本机源目录。

```powershell
$source = 'D:\games\NightReign\地图种子信息0.3'
```

## 按改动选择生成步骤

| 变更 | 操作 | 影响范围 |
| --- | --- | --- |
| 只改界面 | 无需生成 | 检查页面和加载行为 |
| 校对完整 JSON | `python -X utf8 tools/build_seed_index.py` | 更新 `assets/data/seed-index.js` |
| 更新 CSV、点位或建筑类别 | `python -X utf8 tools/build_seed_data.py --source $source --project .` | 生成完整 JSON、点位模型、前端常量、筛选索引和类型图标 |
| 更新大空洞底图 | `python -X utf8 tools/build_map_images.py --source $source --project . --map Hollow` | 更新 `assets/images/Hollow-POI.png` |
| 换中文地图 | 按下文预检、导入 | 更新 `assets/pattern-zh-CN/` |
| 图片或菜单候选变动 | `node tools/build_previews.mjs` | 生成轻量预览并更新 `tools/preview-hashes.json` |

完整 CSV 构建依赖 Python、NumPy 和 pandas。大空洞底图构建使用 NumPy 和 Pillow。单独生成筛选索引只需要 Python 标准库。生成轻量预览使用 Node.js 22+ 和可执行 `ffmpeg`，需包含 libaom-av1 与 libwebp 编码器。

### 导入中文原图

```powershell
python -X utf8 tools/import_seed_images.py --source $source --ranges 0-319,1000-1199 --dry-run
# 核对预检结果，确认要更新原图后再执行这一行
python -X utf8 tools/import_seed_images.py --source $source --ranges 0-319,1000-1199
node tools/build_previews.mjs
```

文件名至少三位数，例如 `map_17.jpg` 对应 `017.jpg`，`map_1000.jpg` 对应 `1000.jpg`。用 `--ranges` 可限制导入批次。英文站和外部图床不参与图片回退。[0.3 版图像差异示例](image-update-before-after.png)

### 预览与缓存

- `assets/previews/seeds/` 中的 1280 像素 AVIF 用于页面预览，用户点击地图时仍可查看 2048 像素中文 JPEG。
- `assets/previews/maps/` 仅用于兴趣点模式。底图与原始 PNG 同为 1536 像素。
- 小菜单按需使用 `assets/previews/icons/` 中的 WebP。候选数超过 8 的菜单共用 `assets/previews/menu/points.webp`，每格 72 × 72 像素。顺序由 `data.js` 的 `MENU_ICON_TYPES` 决定。生成器通过 `tools/app_data.cjs` 读取同一份定义。
- 构建工具按源文件内容、编码参数和目标文件摘要跳过未变化的预览。`--jobs=1` 可限制并发。`--check` 只核对现有文件，无需运行 FFmpeg。原图、预览、索引、清单要对应同一版数据。
- 本地预览服务器对 HTML、脚本、样式和数据用 ETag 协商缓存。图片缓存 10 分钟。调试刚更新的图片时可以强制刷新。正式站点由静态托管服务决定缓存时长。

## 数据模型

完整数据在 `dataset/dataset.json` 的 `poiDatabase.seeds`。`tools/build_seed_data.py` 读取本地 CSV 与历史校准点，写出 `assets/data/slot_model.json` 和 `assets/data/slots.js`。`slots.js` 定义每张地图的点位、坐标、候选、中文名与原图路径。

`seed-index.js` 只保留种子编号、夜王、地形、点位类型编号。类型编号 0 或尾部缺省都表示该种子在这个点位没有建筑。点位 ID 从 1 开始。筛选时未标记点位不参与计算，`empty` 表示确认空地，`unknown` 保留中键标记语义。运行时按点位 ID 精确查找。大空洞有两个点位只相距约 35 个坐标单位，用宽容差按距离匹配容易串位。

### 坐标与分类

- 基础坐标系为 768 × 768。源图 `picX/picY` 使用 4775 × 4775 像素。利用原有 320 个种子的人工校准点得到 `x768 = 0.172240 × picX − 28.64`、`y768 = 0.172353 × picY − 18.09`。网页按百分比将点位放到正方形底图上。
- 大空洞使用 `Special=4`。先变换 `x × 1.0186 − 306` 和 `y × 1.0186 − 260`。地底坐标点 1107、1110、1153、1159、1160、1174、1175 额外加上 (862, 355)。底图使用 `background_4.png` 按仿射关系裁剪。
- `坐标.csv` 中 300、350、2300、2350 等不同编号可能对应同一物理位置。先换算到 768 坐标系，再按 20 像素聚类。生成器会从上一版 `slots.js` 保留旧点位的 ID 与坐标。
- `41xxx/51xxx` 为教堂，`38xxx/524xx` 为大教堂。生成器按 `素材/Construct_<ID>.png` 的内容归并相同外观，默认取组内最小 ID 作为代表。
- 校准工具位于 [extraction.html](http://localhost:8000/extraction.html)。切到 Calibration 模式，拖动定位点后用 Export POI Coordinates 导出 `updatedPOIs`。先核对工具里的旧点位与当前模型，再更新数据源或坐标变换并重新生成。直接编辑生成物会在下次构建时丢失。

### 类型配置

手工维护 `tools/type_config.json`，每次修改后执行完整数据构建和预览更新。

| 字段 | 用途 |
| --- | --- |
| `categoryOrder`、`categoryZH` | 类别顺序及中文名 |
| `types.<key>.label`、`order` | 候选名称与同类顺序 |
| `types.<key>.ids` | 归属的结构 ID。拆分共用外观的结构时，把目标 ID 移到新条目，例如 `forge_50103` 与 `forge_50116` |
| `types.<key>.icon` | 指定图标来源，默认使用该组最小 ID |

若已有 `assets/icons/construct/<key>.png` 与源素材不同，生成器会保留自定义图标。

## 站点图标

首页图标 `assets/icons/site.png` 来自 `favicon.ico` 的 48 像素图层。更新图标时同步检查 `manifest.json` 中的尺寸与路径。

## 复核

```powershell
python -X utf8 tools/build_seed_index.py --check
node tools/verify_app_logic.js
node tools/build_previews.mjs --check
node tools/smoke_test.js
```

数据量变化时同步检查校验脚本的固定样本与数量断言。加载耗时和网络请求数见[性能记录](performance.md)。
