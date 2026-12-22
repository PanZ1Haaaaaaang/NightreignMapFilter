# NightreignMapFilter 开发约定

这里维护《艾尔登法环：黑夜君临》的中文地图种子筛选器。页面使用简体中文。夜王推断资料由 NightreignQuickRef 维护，两个仓库各自提交。

## 工作区与提交

- 本地开发使用 `self-deploy`。先看 `git status -sb`，只暂存本轮涉及的文件，保留已有改动。推送、发布和运行 `publish.sh` 由维护者安排。
- 提交标题使用 `<type>(<scope>): 中文摘要`，例如 `perf(images): 按需请求地图预览`。按可独立回退的改动拆分，生成物与对应的生成器一起审查。
- 本机部署脚本、编辑器配置、测试截图和个人路径留在忽略范围内。按路径检查新增工具，避免把整个 `tools/` 忽略掉。
- 保留原作者 thanosapollo、中文版作者 Cecilia、个人部署维护者和地图作者 Fuwish 的署名与链接。保留速查手册入口。

## 静态站点与数据

- 站点直接使用 HTML、CSS 和浏览器 JavaScript。`node server.js` 启动本地预览，访问 `http://localhost:8000/`。应用资源使用相对路径，兼容静态站点子目录。
- `dataset/dataset.json` 用于完整数据校对。`assets/data/slots.js`、`slot_model.json` 和 `seed-index.js` 来自生成脚本。维护流程见 [开发笔记](docs/dev_note.md)。
- 以地图和点位 ID 匹配建筑，保留未标记与明确空地的区别。种子编号存在间断，不能用数组下标代替种子号。
- 首页只加载筛选所需数据。地图、兴趣点底图和候选图标按需加载，保留原图入口与失败回退。变更图片后同步 `assets/previews/` 与 `tools/preview-hashes.json`。
- 页面和数据路径调整后检查初次载入、重置、键盘切换、触屏操作、空结果、快速切图以及原图回退。使用限速测试比较传输字节数与就绪时间，记录测试条件。

## 验证

从项目根目录运行以下命令。浏览器测试使用 Node.js 22 或更新版本与本机 Chrome / Edge。可用 `CHROME_PATH` 指定浏览器。

```powershell
python -X utf8 tools/build_seed_index.py --check
node tools/verify_app_logic.js
node tools/build_previews.mjs --check
node tools/smoke_test.js
node tools/measure_load.mjs --runs=3 --poi
git diff --check
```

[加载性能与复测方式](docs/performance.md)记录了数据基线与桌面、窄屏的测试方法。
