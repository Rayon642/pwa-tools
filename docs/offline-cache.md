# 离线缓存与更新策略

> 目标：打开工具箱和切换工具时**不访问 GitHub**，只有点门户右上角「↻ 更新」才联网。

## 数据流

| 场景 | 行为 |
|---|---|
| 首次安装（缓存为空） | 联网拉取 `index.html` / `manifest.json` 并写入缓存 |
| 平时打开 / 从门户进入工具 | Service Worker 直接返回各自缓存里的 `index.html`，**零网络请求** |
| 点击「↻ 更新」 | 根 SW 向 GitHub 拉取根页面 + 全部子工具的 HTML（带 `?_=时间戳` 防 CDN 缓存），写入各自缓存，然后刷新页面 |
| 更新失败 | 保留旧缓存，页面提示「继续使用本地缓存」 |
| 离线 | 全部走缓存，正常打开 |

## 缓存名（固定，不再带版本号）

| 缓存名 | 归属 | SW 作用域 |
|---|---|---|
| `toolbox-root` | 门户 | `/pwa-tools/` |
| `toolbox-plant-todo` | 植愈待办 | `/pwa-tools/pwa/plant-todo/` |
| `toolbox-beat` | 节拍 | `/pwa-tools/pwa/beat/` |
| `toolbox-fx` | 汇率计算器 | `/pwa-tools/pwa/fx/` |
| `toolbox-notes` | 便签 | `/pwa-tools/pwa/notes/` |

旧版带版本号的缓存（`toolbox-shell-*`、`plant-todo-v*`、`beat-v*`、`fx-v*`）由各 SW 在 `activate` 时按自己前缀清理，不会误删别人的。

## 新增一个工具时必须做 3 件事

1. 新建 `pwa/<id>/sw.js`，照抄现有子工具 SW，缓存名用 `toolbox-<id>`；
   `activate` 里只清理自己历史前缀（如 `k.indexOf('<id>-v') === 0`）。
2. 在根 `sw.js` 的 `REFRESH_ALL` 的 `targets` 数组里加一行：
   ```js
   { cache: 'toolbox-<id>', path: './pwa/<id>/index.html' }
   ```
3. 门户 `index.html` 加卡片，链接写 `./pwa/<id>/`（不要再带 `?v=` 参数）。

## 为什么不再用 version.json 自检

旧方案每次打开/回到前台都会请求 `version.json` 并可能自动 reload，在 GitHub 慢的网络下会把每次打开都拖慢。
现在版本更新完全由用户主动触发「更新」，页面不再发任何 GitHub 请求。
