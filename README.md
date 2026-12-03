# Eleven 作品集

Eleven 的个人作品集，展示产品设计、交互体验与创意实践。

[访问网站](https://elevendy-git.github.io/eleven-doc/)

Copilot Mac 的界面展示画布统一使用 **1728 × 1117 px**，配套流程图和长图保留原始比例。文案提供中英两个版本。

素材按项目放在 `assets/<project>/` 下，使用小写英文和连字符，根据内容与用途命名，例如 `connectivity-overview.webp`。同组视频、封面和展示板使用同一主名，以 `-poster`、`-board` 区分；项目卡片封面统一为 `cover.webp`。制作版本号和导出倍率不写入正式文件名，产品名称中的版本号可保留。

通过 `tools/portfolio/sync_assets.py` 导入素材时，可在导入计划的 `asset_names` 中指定语义名称；未指定时按章节 ID 和多图序号命名。既有 `_next/` 构建产物及其兼容资源路径保留原名。

`work/`、`output/` 和 `_site/` 用于本地原稿、制作过程及构建输出，不提交到 GitHub。
