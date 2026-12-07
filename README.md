# Eleven 作品集

Eleven 的个人作品集，展示产品设计、交互体验与创意实践。

[访问网站](https://elevendy-git.github.io/eleven-doc/)

Copilot Mac 的界面展示画布统一使用 **1728 × 1117 px**，配套流程图和长图保留原始比例。文案提供中英两个版本。

素材按项目放在 `assets/<project>/` 下，使用小写英文和连字符，根据内容与用途命名，例如 `connectivity-overview.webp`。同组视频、封面和展示板使用同一主名，以 `-poster`、`-board` 区分；项目卡片封面统一为 `cover.webp`。制作版本号和导出倍率不写入正式文件名，产品名称中的版本号可保留。

通过 `tools/portfolio/sync_assets.py` 导入素材时，可在导入计划的 `asset_names` 中指定语义名称；未指定时按章节 ID 和多图序号命名。既有 `_next/` 构建产物及其兼容资源路径保留原名。

`work/`、`output/` 和 `_site/` 用于本地原稿、制作过程及构建输出，不提交到 GitHub。

## 访客统计

使用 [Umami Cloud](https://cloud.umami.is/) 查看访问量、访客来源、地区与设备，以及项目和章节的打开情况。

当前项目为 [Eleven Portfolio](https://cloud.umami.is/analytics/us/websites/71091620-f8e8-4b0d-b026-ac0f1592fd77)，需登录所属账号查看数据。

更换统计项目时，在 Umami 中创建网站，Domain 填 `elevendy-git.github.io`，将生成的 Website ID 填入 `index.html` 中 `/scripts/analytics.js` 标签的 `data-website-id`，再运行 `python3 tools/build/build_site.py` 同步英文页面。ID 留空时统计停用。

仅线上 `/eleven-doc/` 和 `/eleven-doc/en/` 页面启用统计，本地预览不会发送数据。加载统计服务失败不影响网站使用，并尊重浏览器的 Do Not Track、Global Privacy Control 和 Umami 的本地停用设置。

页面访问不包含网址的查询参数和锚点。自定义事件 `project_open` 和 `chapter_open` 仅包含项目 ID、章节 ID、语言及分组；章节事件只在初次打开或主动点击目录时记录，滚动高亮不会重复计数。
