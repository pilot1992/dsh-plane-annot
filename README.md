# 平面标注（dsh-plane-annot）

[![test](https://github.com/pilot1992/dsh-plane-annot/actions/workflows/test.yml/badge.svg)](https://github.com/pilot1992/dsh-plane-annot/actions/workflows/test.yml)
[![license: MITNC](https://img.shields.io/badge/license-MITNC%20(No%20Claude)-orange.svg)](LICENSE)

一个 DeepSeek Harness（DSH）插件：侧边栏「平面标注」「箭头图谱」两个页面，以及 `plane_annot` AI 工具。

**通用的 AI 可读二维平面标注板**：垫一张背景图，在图上画区域（矩形 / 椭圆 / 多边形）、线 / 箭头 / 折线、点位；每条标注可写标题、详细说明、标签、颜色、图层和自定义字段。基础模板固定提供 8 个基础类别（区域 / 多边形区域 / 椭圆 / 路线 / 连线 / 点位 / 笔记 / 时间轴区域）；扩展模板在此基础上追加类别与字段（如怪物、道具等），新建标注板时选择模板即可创建一个空白实例。支持偏移方向指示、时间轴区域与时间轴面板、自由语义的箭头连线、子区域（嵌套）标注与箭头图谱，并可将标注板连同图片打包为压缩包在人和 AI agent 之间传递。数据明文存放在项目文件夹里，人和 AI 读写同一份数据。

> 仓库：<https://github.com/pilot1992/dsh-plane-annot> · 许可证：[MITNC](LICENSE)（MIT + No Claude）

## 功能

### 侧边栏「平面标注」页面

- **标注板**：打开 / 新建（可同时选背景图）；新建时选择模板（基础模板或扩展模板）创建空白实例——实例会快照当时解析出的模板定义，之后修改/删除模板库里的模板不影响已有实例；页面顶部「导入压缩包」可把导出的 `.zip` 还原为新项目。
- **画布**：背景图垫底（显示开关、透明度）、网格与网格吸附；滚轮缩放、空格 + 拖动或中键 / 空白拖动平移；「适应视图」；放大后画布右缘 / 底边出现横竖滑块用于移动视野。
- **绘制工具**：选择（拖动图形、拖控制点改端点 / 顶点 / 边）、点、线 / 箭头、折线、自由线、矩形、椭圆、多边形（单击加点，双击或回车完成，点回起点自动闭合，Esc 取消，右键结束折线）、**连线**（依次点起点标注和终点标注）。
- **左侧栏**：类别列表与计数、图层（显示 / 隐藏 / 锁定 / 新增）、标注列表（搜索标题 / 说明 / 属性、按类别筛选、点击选中；带时间轴 / 时间 / 偏移 / 子标注徽标）。
- **右侧检查器**：标题、类别、图层、颜色、详细说明、标签、几何坐标数值编辑、扩展字段（按类别 schema 渲染 text / textarea / number / boolean / select / color）、时间轴、偏移方向指示、子区域、箭头连线。
- **偏移方向指示（绑定在单条标注上）**：每个标注有自己的 `offset: {dx, dy, note?}`。箭头从标注锚点（点 = 点位；线 = 中点；区域 = 包围盒中心）画出；选中后画布上有金色方向块，**拖动方向块只改方向**，距离 / 角度 / 格数在检查器里用数值设置，并可填写**偏移说明 `note`** 写清这条偏移指代什么、什么在移动或被影响。偏移会显示在画布标签、Markdown、SVG 与 AI 输出里；缺少 `note` 时 `validate` 给出提醒。
- **时间轴区域与时间轴面板**：
  - 把矩形 / 椭圆 / 多边形区域设为「作为时间轴区域」，或使用 `role: "timeline_region"` 的类别（如 `timeline_zone`）。锚点落在区域内的标注获得时间轴维度 `time: {start, duration}`（秒）；在网页里新建 / 拖入时自动接在已有节拍后（默认 3 秒）。
  - 画布上时间轴区域显示为金色虚线框 + 淡金色底，标签带 `⏱` 前缀；已排时间的标注标签显示 `开始–结束s`。
  - 页面底部时间轴面板：每个区域一条时间轴，刻度按秒；拖动彩色条形改开始时间（0.1s 吸附），拖右侧手柄改时长，点击选中对应标注；「自动排时间」把区域内标注按顺序背靠背排成连续时间段；未排时间的标注显示为可点击胶囊；面板可收起。
- **箭头连线（语义自由配置）**：
  - 任意两个标注之间可连一条带箭头的曲线，支持双向、虚线、自定义颜色，语义标签显示在曲线中点；A→B 与 B→A 自动分到两侧不重叠。
  - 连线工具支持连续添加（起点保留，一条标注可指向多个目标）；也可在检查器的「箭头连线」区选方向、选目标后「添加箭头」。
  - 选择模式下点击箭头曲线中段可选中，编辑**语义**（如「会追向」「掉落于」「由它解锁」）、**详细说明**、颜色、双向 / 虚线、交换方向、删除。
  - 箭头存在 `board.json` 的 `links[]`；AI 工具输出、Markdown、SVG（曲线 + 箭头 + 语义标签 + `<title>`）都包含。删除标注会级联删除相关箭头。
- **子区域标注（区域内部细化）**：
  - 任意区域形状可作父区域：选中后点检查器的「进入子区域标注」，或选择模式下**双击区域**进入子区域画布。顶部有面包屑（`地图（顶层） › 父区域 › 子区域…`），可切换任意层级或「↑ 返回上级」。
  - 子画布只显示 / 编辑当前层级的直接子标注，父区域显示为虚线上下文边框、区域外变暗。工具栏、绘制、检查器、扩展字段、偏移、箭头连线、时间轴面板照常工作；新画的标注自动带 `parentId`，子区域可以继续嵌套，子区域内可以画时间轴区域并排时间轴。
  - 左侧列表在有子标注的区域显示 `▣N`；检查器可设置「所属父区域」把标注挂到任意区域或移回顶层。子标注坐标仍是地图全局像素。
  - 拖动父区域或平移父区域坐标时所有后代跟随平移；缩放父区域、改多边形顶点或换形状不会移动子标注。删除父区域会级联删除全部后代及它们相关的箭头。
  - 校验：父区域必须存在、必须是区域形状、不能指向自身或成环；子标注锚点不在父区域内时给出提醒。
- **箭头图谱页面**：侧边栏第二个入口。节点 = 标注（大小随连接数变化，按标注 / 类别着色），边 = 箭头（曲线、箭头、语义标签、颜色 / 双向 / 虚线）。支持拖动节点、滚轮缩放、拖空白平移、适应视图、搜索高亮、显示 / 隐藏孤立标注；点击节点列出「指出的箭头 / 指入的箭头」并可跳转，点击箭头可编辑语义、说明、颜色、双向 / 虚线或删除。
- **顶栏**：切换标注板、刷新、保存（约 0.9 秒防抖自动保存，也支持 Ctrl+S）、标注板设置（标题 / 说明 / 扩展 / 画布宽高，显示 `board.json` 路径）、撤销 / 重做、导出 SVG / Markdown / JSON、导出压缩包。
- **保存与冲突**：客户端保存带 `baseRevision`；服务端按项目扩展逐条校验 / 规范化标注，不合法返回原因；磁盘 revision 已变时返回 409，页面出现冲突条，可选重新加载磁盘版本或用本地版本覆盖。切换标注板 / 返回列表 / 导出 / 上传背景前会先保存本地改动。
- **编辑细节**：画完图形保持当前工具；点类别自动切到该类别默认形状；切换工具 / 类别取消草稿；图层可隐藏 / 锁定（锁定后不能修改 / 删除）；标签支持逗号；文本字段聚焦时记撤销点；界面文案支持中 / 英。
- **快捷键**：`1` 选择、`2` 点、`3` 线、`4` 矩形、`5` 椭圆、`6` 多边形、`7` 折线、`8` 连线；`Delete` 删除选中（标注或箭头）；`Ctrl+D` 复制；`Esc` 取消绘制 / 取消连线拾取 / 取消选中箭头；`Ctrl+S` 保存；空格 + 拖动或中键平移；滚轮缩放。

### AI 工具 `plane_annot`

与页面共用同一份数据，一个工具 + `action` 参数：

`list_projects` · `create_project` · `get_board` · `summary` · `timeline` · `list_annotations` · `get_annotation` · `add_annotation` · `add_annotations` · `update_annotation` · `delete_annotation` · `clear_annotations` · `list_links` · `add_link` · `update_link` · `delete_link` · `set_background` · `update_board` · `list_extensions` · `add_extension` · `validate` · `export` · `export_bundle` · `import_bundle` · `convert_coords`

- **读取**：先 `list_projects` / `get_board` / `list_extensions` 看现状与类别字段；`summary` 给出整板可读摘要；`list_annotations`、`get_annotation`、`list_links`、`timeline` 可过滤查看；`validate` 检查并返回错误 / 提醒。
- **写入**：`add_annotation(s)`、`update_annotation` 直接写标注；`add_annotations` 批量写入，一条出错不影响其他条（返回逐条错误）。公共可选字段：
  - `offset`：`{dx, dy, note?}`（也接受 `{x, y}`、`{distance, angle}`、`{length, angle}`；角度 0=右、90=下、顺时针；`null` 移除）。`note` 为自由文本，说明偏移指代什么 / 什么在移动，建议填写。
  - `time`：`{start, duration}`（秒，也接受 `[start, duration]` 或单个 start）；`null` 移除。
  - `timelineRegion`：`true` 把区域标注设为时间轴区域（仅限 `rect` / `ellipse` / `polygon`），`false` 移除。
  - `parentId`：父区域标注 id（必须是区域形状，不能成环；`null` / 空串移回顶层）。`add_annotations` 可同批创建父区域 + 子标注：给父项一个唯一 `id`，后面子项的 `parentId` 引用它（父项写在子项之前）。
- **删除**：`delete_annotation` 删除标注及其箭头、后代子标注（返回 `removedChildren`）；`clear_annotations` 清空或按 `category` / `layer` 过滤清空（需 `confirm: true` 才能全部清空）。
- **坐标**：像素原点左上、x 向右、y 向下；扩展 `grid` 定义格宽高，`convert_coords` 做像素 ↔ 格换算（角点像素 = 格 × 格宽；整数格的格中心 = `(tileX + 0.5) × 格宽`）。
- **默认图层推断**：`rect` / `ellipse` / `polygon` → `regions`；`line` / `polyline` → `routes`；`note` 类别的点 → `notes`；其余点 → `objects`。
- **校验**：`validate` 检查未知类别、缺必填属性、select 不在可选项、数字越界、几何无效、颜色格式、图层不存在、id 重复、type 与 shape.kind 不一致、offset / time 数值、timelineRegion 形状、parentId（父区域存在 / 区域形状 / 非自身 / 无循环）、箭头端点等；提醒项（不算失败）：time 不在任何时间轴区域内、时间轴区域为空 / 全未排时间、`role: timeline_region` 未设 timelineRegion、时间轴区域嵌套、箭头语义与说明为空、偏移缺少 note、子标注锚点不在父区域内。
- **交付**：`export_bundle` 打包，对方用 `import_bundle` 导入为新项目；或直接读包里的 `AGENT_GUIDE.md` / `summary.txt` / `board.json`。

## 数据存储

根目录由插件配置 `rootDir` 指定（例如 `./plane-annot` 或你自己的数据目录）：

```
plane-annot/
  extensions/*.json            # 全局扩展模板库（模板定义；新建实例时选用）
  <项目id>/
    board.json                 # 标注板实例 + 全部标注（唯一数据源）
    images/<背景图>            # 背景图（复制进项目）
    exports/<项目id>.<md|svg|json|txt|zip>  # 导出文件
    extensions/*.json          # 实例创建时快照的模板定义 + 项目级扩展模板
```

`board.json`（`schema: "plane-annot/1"`）：

- `canvas`：`{width, height, background: {type: "image" | "none", src: "images/x.png", opacity, visible}}`
- `extension`：扩展 id（默认 `generic`）
- `grid`：可选网格覆盖（否则用扩展的 grid）
- `layers`：`[{id, name, visible, locked}]`
- `annotations[]`：`{id, category, type, shape, title, description, tags[], color, layer, props, offset?, time?, timelineRegion?, parentId?, author, createdAt, updatedAt}`
  - `shape`：`point {x,y}` / `line {x1,y1,x2,y2,arrow?}` / `polyline {points,arrow?,closed?}` / `rect {x,y,w,h}` / `ellipse {cx,cy,rx,ry}` / `polygon {points}`
  - `props`：扩展类别 `fields` 定义的字段值（写入时缺省自动补默认值并校验）
  - `offset`：`{dx, dy, note?}`（像素；右 / 下为正）
  - `time`：`{start, duration}`（秒）
  - `timelineRegion`：`true` 表示时间轴区域；锚点落在区域内的标注归属面积最小的包含区域
  - `parentId`：父区域标注 id（子区域层级；坐标仍为全局像素）
- `links[]`：`{id, from, to, label, description, color, bidirectional, dashed, author, createdAt, updatedAt}`
  - `from` / `to`：标注 id（必须存在、不能相同；删除标注时级联删除）
  - `label`：箭头语义（自由文本）；`description`：详细说明；`color` 默认 `#ffd166`

## 压缩包导出与导入

- **导出**：编辑器顶栏 `ZIP` 按钮（浏览器下载 `<project>-bundle.zip`），AI 工具 `plane_annot action=export_bundle project=...`（写到 `<项目>/exports/`），或 `GET /dsh-plane-annot/bundle/export?project=...`。
- **包内容**（根目录一层为 `<board-id>/`）：
  - `AGENT_GUIDE.md` — 给没有安装本插件的 AI agent 的双语阅读 / 编辑指南（字段、坐标、形状、扩展与 props 选项解码、时间轴、偏移、箭头连线、子区域、校验规则、无插件改法、包内文件清单）。
  - `README.md`、`summary.txt` — 标注板说明与纯文本摘要。
  - `board.json`、`extensions.resolved.json`（合并后的模板与 select 选项 id → 显示名）、`extensions/*.json`（实例模板快照 / 项目级扩展；若实例仍引用未随包携带的全局模板，会附带独立定义 `bundle-<id>.json`）。
  - `images/…`、`exports/<project>.md|svg`、`manifest.json`（格式 `plane-annot-bundle/1`、统计、阅读顺序、文件字节数与 sha256）。
- **导入**：项目列表顶栏「导入压缩包」，或 `plane_annot action=import_bundle path=<zip> [project=...] [overwrite=true]`，或 `POST /dsh-plane-annot/bundle/import`。
  - 导入时校验 zip 完整性（CRC）、条目路径安全、manifest sha256、`board.json` 与全部标注 / 箭头 / 时间轴 / 偏移 / 子区域合法性。
  - 默认作为新项目导入：不指定 `project` 时沿用原 id，重名自动加 `-imported` / `-imported-2`；指定已存在项目需 `overwrite=true`。图片、扩展、自定义字段、层级与箭头语义全部恢复，导入后自动重新生成 Markdown / SVG 导出。

## 基础模板、扩展模板与实例

- **基础模板（固定）**：`generic`，内置在核心中，固定提供 8 个基础类别：`region`（区域）、`area`（多边形区域）、`oval`（椭圆）、`route`（路线/划线）、`line`（连线/箭头）、`point`（点位）、`note`（文字笔记）、`timeline_zone`（时间轴区域）。每个扩展模板与每个实例始终拥有这 8 个类别，不能删除、改名或移除基础字段；扩展模板只能给基础类别追加新字段。
- **扩展模板**：在基础模板上追加自己的类别与字段，例如给游戏设计追加「怪物」「道具」预设。模板是 JSON：放在全局模板库 `<rootDir>/extensions/`、项目级 `<项目>/extensions/`，或用 `plane_annot action=add_extension` 注册。模板自动继承基础模板；`extends` 可继续继承其他模板（字符串或数组，后写覆盖同 id 的非基础类别、追加新类别，检测循环继承）。
- **实例**：一个标注板就是一个实例。新建标注板时选择一个模板，就得到一个空白实例；实例创建时把当时解析出的完整模板快照写入 `<项目>/extensions/<模板id>.json`。之后再修改或删除模板库里的模板，已有实例仍按自己的快照工作；想用新模板就新建实例（或在标注板设置里切换到另一个模板，同样会快照）。

扩展模板 JSON 示例（在基础模板上追加「怪物」「道具」类别）：

```json
{
  "id": "my-extension",
  "name": "我的模板",
  "description": "说明",
  "extends": "generic",
  "grid": { "cellWidth": 16, "cellHeight": 16, "originX": 0, "originY": 0, "label": "格" },
  "palette": ["#4dd0e1", "#ffd166"],
  "categories": [
    {
      "id": "monster", "name": "怪物", "color": "#ef5350", "glyph": "☠",
      "defaultShape": "point", "description": "……",
      "fields": [
        { "key": "kind", "label": "类型", "type": "select", "required": true, "options": [{ "value": "slime", "label": "史莱姆" }, { "value": "boss", "label": "首领" }], "default": "slime" },
        { "key": "hp", "label": "血量", "type": "number", "min": 1, "max": 999, "default": 10 },
        { "key": "note", "label": "备注", "type": "textarea", "default": "" }
      ]
    },
    {
      "id": "item", "name": "道具", "color": "#4dd0e1", "glyph": "◆",
      "defaultShape": "point", "description": "……",
      "fields": [
        { "key": "usable", "label": "可使用", "type": "boolean", "default": true },
        { "key": "count", "label": "数量", "type": "number", "min": 1, "max": 99, "default": 1 }
      ]
    }
  ]
}
```

- 字段类型：`text`、`textarea`、`number`（`min` / `max` / `step`）、`boolean`、`select`（`options: [{value, label}]`）、`color`。
- 形状：`point`、`line`、`polyline`、`rect`、`ellipse`、`polygon`（类别可设 `defaultShape`）。
- 类别角色 `role`：支持 `timeline_region`——该类别的新标注自动设为时间轴区域，区域内标注获得时间轴维度。
- 模板 id `generic` 保留给固定基础模板，不能覆盖或删除；手写的 `generic.json` 会被忽略。

## 安装与测试

- 从仓库克隆后，在 DSH 里安装插件目录（`plugin_manager action=install_bundle` / `add`，或在 profile 中链接该目录）；插件配置 `cordis.patch.yml` 的 `rootDir` 决定标注板数据目录，按需修改。
- 无 npm 运行时依赖；Node 20+ 可跑测试：`node test/host.test.mjs`（或 `npm test`）——**197 项测试全部通过**（扩展合并、标注 CRUD 与校验、时间轴 / 偏移 / 箭头连线、子区域层级、导出、Web 路由、压缩包导出导入往返、自定义扩展可移植、手改 board 校验等）。
- 许可证：[MITNC](LICENSE)（MIT + No Claude）。
