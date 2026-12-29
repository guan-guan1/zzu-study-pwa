# 郑大期末自习室 · PWA MVP

把原来两份各自独立的刷题 HTML 合成一个可安装的静态网站：一个首页、两门科目（毛概 / 中国近现代史纲要）。

## 这版解决了什么

- 首页用两张卡片进入两门科目，显示各自的已练题数和错题数。
- 答题记录沿用原页面的存储结构与键名（`zzu-maogai-2026-v1`、`zzu-jindai-2026-v1`），每次保存都会写入 `localStorage`。在同一个浏览器里刷新、关闭标签页、重开浏览器或从桌面图标打开，记录仍在。
- 顶部新增「返回首页」「导出记录」「导入记录」；保存成功会提示「记录已保存到此浏览器」，保存失败会明确警告并提示先导出。
- 自动保存出错时不会静默失败；如果本机已有记录但读取/解析失败，会暂停自动保存，避免用空白进度覆盖旧记录，并提供「下载原始记录」「放弃原记录并重新开始」。
- 带 manifest、图标、Service Worker：首页和共享资源会预缓存；联网打开过的科目离线也能使用，未缓存过的科目离线时显示提示页。

## 使用边界（重要）

- 记录只在这台设备的当前浏览器、当前站点地址下有效；不上传服务器，也不需要账号。
- 清除网站数据、使用无痕/隐私窗口、换浏览器或换设备，记录不会跟过去（请先导出）。无痕模式下通常不能持久保存。
- 浏览器在存储紧张时可能回收站点数据；页面会请求 persistent storage，但不保证浏览器一定授予。重要进度请定期导出 JSON。
- 旧文件是在 `file://` 下用的独立来源，**不能自动继承旧记录**。需要保留旧进度时：先在旧页面点「导出记录」保存 JSON，再在新页面进入对应科目点「导入记录」选择该文件。两科分别导出、分别导入。
- 原题目与答题逻辑保持不变。

## 本地预览

在项目根目录运行（PWA 的 Service Worker 需要 `localhost` 或 HTTPS，不能直接双击 HTML）：

```powershell
python -m http.server 8765
```

打开 <http://localhost:8765/site/>，模拟 GitHub Pages 的子路径部署。也可以运行 `python -m http.server 8765 --directory site` 后打开 <http://localhost:8765/>。

## 已上线地址

- 站点：<https://guan-guan1.github.io/zzu-study-pwa/>
- 仓库：<https://github.com/guan-guan1/zzu-study-pwa>（公开）

正式使用时请打开上面的 HTTPS 地址并保持联网首次加载；之后可以把站点安装为应用，并离线使用已打开过的科目。

## 发布到 GitHub Pages

采用分支发布，不需要 GitHub Actions 权限：`main` 保存源码，`gh-pages` 分支保存 `site/` 的静态文件。仓库的 **Settings → Pages** 已设为从 `gh-pages` 分支根目录发布。

更新站点时在项目根目录执行：

```powershell
git push origin main
$deployCommit = (git subtree split --prefix=site) | Select-Object -Last 1
git push -f origin "$($deployCommit):refs/heads/gh-pages"
```

推送后等待 Pages 构建完成，访问 <https://guan-guan1.github.io/zzu-study-pwa/>。首次使用或更新了 Service Worker 后，如果浏览器仍显示旧版本，请强制刷新或稍等片刻再打开。

## 后续更新题目或页面

- 两份科目页面在 `site/maogai/index.html`、`site/jindai/index.html`；共享逻辑在 `site/assets/shared.js`，离线策略在 `site/sw.js`。
- 更新静态资源后，把 `site/sw.js` 里的 `CACHE_VERSION` 改成新值，再推送。已安装的 PWA 可能需要刷新两次或重新打开才能切到新版本。
- 不要随意改 `STORE_KEY`/存储键名，否则会读不到旧进度。

## 文件结构

```text
site/                         可直接部署的静态站点
  index.html                  首页（两科入口、进度概览、安装按钮、使用说明）
  maogai/index.html           毛概（原单文件 + 最小存储/备份改动）
  jindai/index.html           纲要（同上）
  manifest.webmanifest        PWA 清单
  sw.js                       Service Worker 离线缓存
  offline.html                未缓存页面的离线提示
  assets/shared.js|css        存储保护、导入导出入口、Service Worker 注册
  assets/home.css             首页样式
  assets/icon-*.png           应用图标
```

## 验收清单

- 首页、两门科目在子路径下能互相跳转，题目与原有题型不受影响。
- 作答后刷新、重新打开页面，已练/错题记录仍在；首页卡片数字与科目页一致。
- 导出 JSON 后清除该站点数据，再导入，记录恢复；导入非法文件时不覆盖现有记录并给出提示。
- 浏览器阻止存储时，页面仍可答题但有可见的保存失败警告。
- 已有可读记录在解析/结构校验失败时，页面保护原数据且不自动写回。
- 首次联网加载后，在浏览器中安装应用；离线打开已缓存科目可用。
