# Nightreign Map Filter

<div align="center">

[![Elden Ring Nightreign](https://img.shields.io/badge/Elden_Ring-Nightreign-blue)](https://www.bandainamcoent.com/games/nightreign)
![License: GPL v3](https://img.shields.io/badge/License-GPL%20v3-yellow.svg)
![GitHub last commit](https://img.shields.io/github/last-commit/PanZ1Haaaaaaang/NightreignMapFilter)

[![Map Filter](https://img.shields.io/badge/Map%20Filter-View%20Online-FF1493?style=for-the-badge&logo=github)](https://PanZ1Haaaaaaang.github.io/NightreignMapFilter/)
[![Reference Notebook](https://img.shields.io/badge/Reference%20Notebook-View%20Online-8B5CF6?style=for-the-badge&logo=github)](https://PanZ1Haaaaaaang.github.io/NightreignQuickRef/)

</div>

## About

按夜王、特殊地形和兴趣点筛选《艾尔登法环：黑夜君临》的 520 个中文地图种子。可直接选择种子编号，用方向键切换地图，点击预览查看原始大图。

- 中文版：[Cecilia](https://github.com/xxiixi/NightreignMapFilter)
- 原项目：[Github@thanosapollo](https://github.com/thanosapollo/nightreign-mapseed-recogniser)
- 中文版地图种子来源：[Bilibili@Fuwish](https://www.bilibili.com/video/BV1xGe1zrEED/?spm_id_from=333.337.search-card.all.click&vd_source=37640654dbdd4ab80b471a16ac6da3c0)

<p align="center">
  <img src="assets/images/screenshot.png" alt="按夜王和特殊地形筛选地图种子" width="900"/>
</p>

## 本地使用

已包含筛选索引与轻量预览。使用 Node.js 22 或更新版本即可启动，无需安装 npm 依赖。

```powershell
git clone -b self-deploy https://github.com/PanZ1Haaaaaaang/NightreignMapFilter.git
cd NightreignMapFilter
node server.js
```

在浏览器中打开 [地图筛选器](http://localhost:8000/)。首屏不下载地图。选择编号后加载 AVIF 预览，预览不可用时自动尝试原始 JPEG。兴趣点底图和建筑图标只在使用时加载。

- [数据生成与图片更新](docs/dev_note.md)
- [加载性能与复测](docs/performance.md)
- [开发约定](AGENTS.md)

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=xxiixi/NightreignMapFilter&type=Date)](https://www.star-history.com/#xxiixi/NightreignMapFilter&Date)

## Stargazers

<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset="https://reporoster.com/stars/dark/xxiixi/NightreignMapFilter">

  <img
    src="https://reporoster.com/stars/xxiixi/NightreignMapFilter"
    alt="Stargazers repo roster for @xxiixi/NightreignMapFilter">
</picture>
