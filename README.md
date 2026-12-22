<div align="center">

# NightreignMapFilter

[![Elden Ring Nightreign](https://img.shields.io/badge/Elden_Ring-Nightreign-blue)](https://www.bandainamcoent.com/games/nightreign)
[![License: GPL v3](https://img.shields.io/badge/License-GPL%20v3-yellow.svg)](LICENSE)
![GitHub last commit](https://img.shields.io/github/last-commit/PanZ1Haaaaaaang/NightreignMapFilter/self-deploy)
![Map Data](https://img.shields.io/badge/Map_Data-0.3-8B5CF6)

[![Map Filter](https://img.shields.io/badge/Map%20Filter-View%20Online-FF1493?style=for-the-badge&logo=github)](https://PanZ1Haaaaaaang.github.io/NightreignMapFilter/)
[![Reference Notebook](https://img.shields.io/badge/Reference%20Notebook-View%20Online-8B5CF6?style=for-the-badge&logo=github)](https://PanZ1Haaaaaaang.github.io/NightreignQuickRef/)

**《艾尔登法环：黑夜君临》中文地图种子筛选器**

根据夜王、特殊地形和已发现的建筑，从 520 个种子中找到本局地图。

</div>

> [!IMPORTANT]
> ## Fork 声明
>
> 本仓库是 [Cecilia（xxiixi）](https://github.com/xxiixi) 维护的中文版 [xxiixi/NightreignMapFilter](https://github.com/xxiixi/NightreignMapFilter) 的 **fork**。
> 中文版基于 [thanosapollo](https://github.com/thanosapollo) 开发的英文原作 [nightreign-mapseed-recogniser](https://github.com/thanosapollo/nightreign-mapseed-recogniser)。
>
> [PanZ1Haaaaaaang](https://github.com/PanZ1Haaaaaaang) 维护本仓库的筛选界面、地图预览和个人站点。网站页脚保留了两位作者的署名，并链接到 Cecilia 的个人主页和英文原作仓库。
> 如果这个工具帮到了你，欢迎给[中文版上游](https://github.com/xxiixi/NightreignMapFilter)和[英文原作](https://github.com/thanosapollo/nightreign-mapseed-recogniser)点一个 Star ⭐

## 在线访问

| 站点 | 用途 |
| --- | --- |
| [地图种子筛选器（本站）](https://PanZ1Haaaaaaang.github.io/NightreignMapFilter/) | 筛选种子、标记兴趣点、查看中文地图原图 |
| [黑夜君临速查手册](https://PanZ1Haaaaaaang.github.io/NightreignQuickRef/) | 查阅游戏数据与机制。根据守夜 Boss 和特殊事件判断夜王，请前往[强敌与事件 → 夜王推断](https://PanZ1Haaaaaaang.github.io/NightreignQuickRef/?page=enemies-events&section=nightlord-inference) |
| [Cecilia 的中文版](https://xxiixi.github.io/NightreignMapFilter/) | 中文版上游站点 |
| [thanosapollo 的英文版](https://thanosapollo.github.io/nightreign-mapseed-recogniser/) | 英文原作站点 |

## 如何找到本局地图

1. **选择已知条件。** 夜王未知时保留「全部」。确认宁姆韦德没有特殊地形时选「默认」，尚未确认地形时保留「全部」。
2. **标记兴趣点。** 选定地形后开启「兴趣点筛选」，点击底图上的橙色点，选择对应建筑。确认是空地时选「该点位没有建筑」，没去过的点保持未标记。
3. **比对候选地图。** 点击匹配的种子编号，用 <kbd>←</kbd> 和 <kbd>→</kbd> 切换，点击预览打开高清原图。需要继续筛选时点击「返回标记」。

如果没有匹配结果，可以右键取消单个标记，触屏设备再次点开该点即可取消。「清空标记」会保留夜王和地形。

<p align="center">
  <img src="assets/images/screenshot.png" alt="地图种子筛选器的筛选条件、匹配种子与地图预览" width="900"/>
</p>

## 地图数据与致谢

中文地图和点位数据来自 [Fuwish 的《黑夜君临 · 地图筛选器》](https://www.bilibili.com/video/BV1xGe1zrEED/)，本站使用《地图种子信息》0.3 版。

| 地形 | 默认 | 山顶 | 火山口 | 腐败森林 | 隐城 | 大空洞 | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 种子数 | 240 | 50 | 50 | 50 | 50 | 80 | **520** |

感谢 Cecilia 的中文本地化工作，也感谢 thanosapollo 开发英文原作。根据[原作说明](README.org)，该工具建立在 [thefifthmatt](https://github.com/thefifthmatt) 的工作基础上。

## 本地开发

本站使用 HTML、CSS 和原生 JavaScript。仓库已包含筛选索引和地图预览，使用 Node.js 22 或更新版本即可启动，无需安装 npm 依赖。

```powershell
git clone --branch self-deploy https://github.com/PanZ1Haaaaaaang/NightreignMapFilter.git
cd NightreignMapFilter
node server.js
```

打开 [本地筛选器](http://localhost:8000/)。首页只加载筛选所需的索引，选择地图后按需加载 AVIF 预览，预览失败时自动回退到 JPEG 原图。

- [开发与提交约定](AGENTS.md)
- [数据生成、点位校对与图片更新](docs/dev_note.md)
- [加载性能与复测方法](docs/performance.md)

## 发布到 GitHub Pages

本仓库在 `self-deploy` 维护源码，GitHub Pages 从 `gh-pages` 的根目录发布。在仓库根目录运行 `git status -sb`，确认位于 `self-deploy` 且已提交改动。首次使用时用 `git remote -v` 核对 `origin` 指向自己的仓库。

用 **Git Bash** 执行以下命令即可同步源码并发布网站。

```bash
bash ./publish.sh
```

在 Windows PowerShell 中也可以直接调用 Git 自带的 Bash，避免默认的 `bash` 指向 WSL。

```powershell
& (Join-Path (git --exec-path) '../../../bin/bash.exe') ./publish.sh
```

- [发布脚本](publish.sh)使用 Node.js 22+ 核对种子、点位和预览图。需要先看变更统计时，使用 `bash ./publish.sh --dry-run`。预检会读取远端分支，不会推送。
- 脚本从 `self-deploy` 的当前提交提取页面、`assets/` 和许可证，沿用 `origin/gh-pages` 的历史，保留已有的 `CNAME` 并写入 `.nojekyll`。无需创建或切换本地发布分支。
- 源码和站点在一次推送中更新。脚本先确认提交可以快进，再用 `--force-with-lease` 指定远端的预期提交号，防止覆盖他人的新提交。站点文件未变时只同步源码。
- 推送完成后，在 [GitHub Actions](https://github.com/PanZ1Haaaaaaang/NightreignMapFilter/actions) 查看部署结果，再打开[线上地图筛选器](https://PanZ1Haaaaaaang.github.io/NightreignMapFilter/)检查。

## License

[GNU GPL v3](LICENSE) · 与原项目保持一致

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=PanZ1Haaaaaaang/NightreignMapFilter&type=Date)](https://www.star-history.com/#PanZ1Haaaaaaang/NightreignMapFilter&Date)
