/**
 * Portable annotation bundles (.zip) for dsh-plane-annot.
 *
 * A bundle carries everything a human or an AI agent needs to understand the
 * board WITHOUT this plugin installed:
 *   <id>/AGENT_GUIDE.md           bilingual machine/human reading guide + schema
 *   <id>/README.md                short bundle overview
 *   <id>/manifest.json            format, stats, file list with sha256
 *   <id>/board.json               source of truth (annotations, links, ...)
 *   <id>/extensions.resolved.json merged extension (category labels, field options)
 *   <id>/summary.txt              plain-text dump of the whole board + extension schema
 *   <id>/images/...               background images
 *   <id>/extensions/*.json        project-local extensions (plus a standalone override if needed)
 *   <id>/exports/<id>.md|.svg     human-readable docs & vector overview
 *
 * With the plugin installed, the bundle can be imported back (UI “导入压缩包” or
 * plane_annot action=import_bundle path=...).
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  boardSummary,
  extensionText,
  exportMarkdown,
  exportSvg,
  timelineView,
  normalizeExtension,
} from './schema.js'
import { createZip, readZip, safeEntryName } from './zip.js'

export const BUNDLE_FORMAT = 'plane-annot-bundle/1'
const HERE = path.dirname(fileURLToPath(import.meta.url))
let PLUGIN_VERSION = '0.0.0'
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'package.json'), 'utf8'))
  if (typeof pkg.version === 'string') PLUGIN_VERSION = pkg.version
} catch { /* package.json is optional at runtime */ }

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const isText = (rel) => /\.(md|txt|json|svg|js|mjs|cjs|html|css|yml|yaml)$/i.test(rel) || rel.endsWith('AGENT_GUIDE.md')

function walkFiles(dir, relBase = '') {
  const out = []
  if (!fs.existsSync(dir)) return out
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  for (const ent of entries) {
    const rel = relBase === '' ? ent.name : `${relBase}/${ent.name}`
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) out.push(...walkFiles(full, rel))
    else if (ent.isFile()) out.push({ rel, full })
  }
  return out
}

function safeProjectId(raw) {
  let s = String(raw ?? '').trim().replace(/[\\/:*?"<>|\s]+/g, '-')
  s = s.replace(/[^A-Za-z0-9\u4e00-\u9fa5._-]/g, '').replace(/^[.\-]+|[.\-]+$/g, '').slice(0, 48)
  return s
}

function boardCounts(board) {
  const timelines = Array.isArray(board.timelines) ? board.timelines.length : 0
  const timelineItems = (board.timelines ?? []).reduce((n, t) => n + (Array.isArray(t.items) ? t.items.length : 0), 0)
  const references = Array.isArray(board.references) ? board.references.length : 0
  return {
    annotations: (board.annotations ?? []).length,
    links: Array.isArray(board.links) ? board.links.length : 0,
    layers: (board.layers ?? []).length,
    timelines,
    timelineItems,
    references,
  }
}

/** Bilingual self-contained reading guide: an agent without the plugin can understand & edit the board. */
export function buildAgentGuide({ board, ext, manifest, hasImages, exportNames }) {
  const counts = manifest.board.stats
  const catLines = (ext.categories ?? []).map(c => {
    const fields = (c.fields ?? []).map(f => {
      const opts = f.type === 'select' ? ` options: ${(f.options ?? []).map(o => `${o.value}=${o.label}`).join(' | ')}` : ''
      return `${f.key}(${f.type}${f.required ? ', required' : ''})${opts}`
    }).join('; ')
    return `- \`${c.id}\` — ${c.name}${c.role ? ` [role=${c.role}]` : ''}${c.description ? `：${c.description}` : ''}${fields ? `\n  fields: ${fields}` : ''}`
  }).join('\n')
  return `# Agent Guide / AI 阅读指南 — ${board.title || board.id}

> Bundle format \`${BUNDLE_FORMAT}\` · generator \`dsh-plane-annot\` v${PLUGIN_VERSION} · exported ${manifest.generator.exportedAt}
> Board \`${board.id}\` · extension \`${ext.id}\` (${ext.name}) · ${counts.annotations} annotations · ${counts.links} arrow links · canvas ${board.canvas.width}×${board.canvas.height} px

你**不需要安装 dsh-plane-annot 插件**也能完整理解这个包：所有内容都是明文 JSON / Markdown / 文本 / PNG 图片。
An agent **without the plugin** can understand this bundle completely: everything is plain JSON / Markdown / text / PNG.

**基础模板与扩展模板 / Base template and extension templates**：\`generic\` 是固定基础模板，8 个基础类别（region / area / oval / route / line / point / note / timeline_zone）始终存在，不能删除；扩展模板在基础模板上追加类别与字段（如怪物、道具等），本包实例创建时已把所选模板快照进 \`extensions/\`，\`extensions.resolved.json\` 就是该实例实际使用的完整模板（含固定基础类别）。
The \`generic\` base template's 8 categories are always present; extension templates append categories/fields on top. Each instance snapshots its selected template into \`extensions/\` when created; \`extensions.resolved.json\` is the effective template for this bundle.

## 1. 先读什么 / Reading order

1. **摘要**：\`summary.txt\` — 整块标注板的人类可读全文（标注、属性、时间轴、箭头连线）+ 扩展字段说明。
2. **事实源（source of truth）**：\`board.json\` — 机器可读数据；下面第 2–8 节是完整字段说明。
3. **扩展解释**：\`extensions.resolved.json\` — 类别名称、字段标签、select 选项 id→显示名的映射（\`props\` 里存的是选项 id，用它可以翻译成人类可读文字）。
4. **可读文档 / 图**：${exportNames.length > 0 ? exportNames.map(n => `\`${n}\``).join('、') : '（无）'}；${hasImages ? '背景图在 `images/` 下（`board.canvas.background.src` 指向它）。' : '没有背景图。'}

安装插件的 agent：直接 \`plane_annot action=import_bundle path=<本 zip>\` 导入到新项目，再用 \`get_board\` / \`summary\` / \`validate\` / \`get_annotation\` 读取；或让用户在「平面标注」页面点「导入压缩包」。然后可以 \`add_annotation\` / \`update_annotation\` / \`add_link\` / \`update_link\` 等修改。
Plugin users: import via UI “导入压缩包” or the \`import_bundle\` tool action, then use \`plane_annot\` normally.

## 2. 坐标系统 / Coordinate system

- 像素坐标：原点在左上角，x 向右，y 向下（\`coordinateSystem: "pixels (origin top-left, x right, y down)"\`）。
- 网格：\`${ext.grid ? `${ext.grid.cellWidth}×${ext.grid.cellHeight} px / ${ext.grid.label || '格'}，origin (${ext.grid.originX || 0}, ${ext.grid.originY || 0})` : '未定义'}\`；格坐标 = \`(px - origin) / cellWidth|Height\`（格中心 = 整数格 + 0.5）。
- 区域形状类型：\`rect\`、\`ellipse\`、\`polygon\`；点位/线形状：\`point\`、\`line\`、\`polyline\`。

## 3. 标注对象 / Annotation object (\`board.annotations[]\`)

\`\`\`json
{
  "id": "a-xxxx", "category": "trigger", "type": "point",
  "shape": { "kind": "point", "x": 3822.4, "y": 2416 },
  "title": "示例标注", "description": "……", "tags": ["demo"],
  "color": "#4dd0e1", "layer": "objects", "props": { "trigger": "phone_pickup" },
  "offset": { "dx": -64, "dy": 32 },
  "time": { "start": 5.8, "duration": 0.4 },
  "timelineRegion": true,
  "author": "ai", "createdAt": "…", "updatedAt": "…"
}
\`\`\`

- \`shape\`:
  - point: \`{kind:"point", x, y}\`
  - line: \`{kind:"line", x1, y1, x2, y2, arrow?}\`
  - polyline: \`{kind:"polyline", points:[[x,y],…], arrow?, closed?}\`
  - rect: \`{kind:"rect", x, y, w, h}\`（x/y 左上角）
  - ellipse: \`{kind:"ellipse", cx, cy, rx, ry}\`
  - polygon: \`{kind:"polygon", points:[[x,y],…]}\`（至少 3 点）
- 锚点（anchor）：point=点位；line=中点；polyline=端点→末端中点；region(rect/ellipse/polygon)=包围盒中心。时间轴归属、偏移箭头、箭头连线都从锚点算。
- \`props\`：按扩展类别 \`fields\` 填值；field 类型 \`text | textarea | number | boolean | select | color\`；\`select\` 存的是 option 的 \`value\`（用 \`extensions.resolved.json\` 的 \`options[].label\` 翻译）。
- 字段显隐/自动补默认值：AI 新增标注时缺省的 props 会按扩展默认值补齐；\`required\` 字段缺失会校验失败。
- **\`parentId\`（可选）— 子区域标注 / sub-region**：指向另一个**区域形状**（rect/ellipse/polygon）标注的 id，表示这条标注属于该区域内部（可以嵌套多层）。子标注的坐标仍是**地图全局像素**，与父区域重叠对齐；时间轴、偏移、箭头连线、props、说明等所有核心能力在子标注上照常可用。同一父区域下的子标注组成它的「子区域画布」：在插件里双击区域或点「进入子区域标注」即可像整张地图一样继续画子区域/点位/线、编辑字段、画时间轴区域并排时间轴、加偏移与箭头；主地图默认只显示顶层标注（父区域带子标注数量徽标）。父区域必须保持区域形状；\`parentId\` 不能指向自身或形成循环；子标注锚点不在父区域范围内时 validate 给提醒。拖动父区域/平移父区域时其所有后代标注跟随移动（纯平移；缩放父区域不会缩放子标注）；删除父区域会级联删除全部后代标注与相关箭头。\`parentId: null\` 或空串移除。

## 4. 扩展 / Extension

\`\`\`json
{
  "id": "${ext.id}", "name": "${ext.name}", "chain": ${JSON.stringify(ext.chain ?? [ext.id])},
  "categories": [ { "id": "…", "name": "…", "color": "#…", "glyph": "…", "defaultShape": "point|line|polyline|rect|ellipse|polygon", "role?": "timeline_region", "fields": [ { "key": "…", "label": "…", "type": "select", "options": [{ "value": "…", "label": "…" }] } ] } ]
}
\`\`\`

本板的类别（字段在括号里）：
${catLines || '- （未定义类别）'}

## 5. 时间轴 / Timelines（独立数据，显式引用标注 + 说明；关联区域默认只引用内部）

- 时间轴独立于区域几何：\`board.timelines[]\` 每条时间轴有自己的标题/说明，成员是**显式引用**的标注（不是区域内全部标注）。
- **只包含用户选择引用的那部分标注**；同一区域里没被引用的标注就是普通恒定标注，不进时间轴。
- 时间轴条目：\`{ id, annotationId, start, duration, note, external? }\`（秒；note 是这条节拍在时间轴里的说明）。
- **关联区域 \`regionId\` 与内部引用范围**：当时间轴关联了区域，默认只能引用该区域**内部**的标注：区域内部的标注，以及内部标注的子区域内部标注（递归，按 \`parentId\` 与几何包含逐层嵌套）。插件用层级选择器逐层进入选择，避免混在一起。
- **外部引用**：引用非子级标注（区域外，或父级不在区域内）必须设 \`external: true\`，否则校验报错；内部标注不需要 external（标了会给提醒）。关联区域自身不能作为条目。切换 \`regionId\` 时插件/工具会自动按新区域重算已有条目的 external 标记。
- 可选 \`regionId\`：关联区域；在画布/SVG 上给该区域金色虚线框，并限制默认引用范围。
- 旧版数据（标注带 \`timelineRegion:true\` + \`time:{start,duration}\`）会在读取时自动迁移为 \`board.timelines\`（只迁入带 time 的标注）；新数据不要再写 annotation.time / timelineRegion。
- 例子：\`"timelines": [{ "id": "t-1", "title": "开场过场", "description": "…", "regionId": "a-region", "items": [{ "id": "ti-1", "annotationId": "a-1", "start": 0, "duration": 3, "note": "第一拍说明" }, { "id": "ti-2", "annotationId": "a-outside", "start": 3, "duration": 2, "note": "外部引用示例", "external": true }] }]\`

## 6. 偏移方向指示 / Offset indicator（每条标注独立，通用表达）

- 任意标注可带 \`offset: {dx, dy, note?}\`（像素，右/下为正）；脚本/工具也可写 \`{distance, angle, note?}\` 或 \`{length, angle, note?}\`（角度：0=右、90=下、顺时针），读取时统一成 dx/dy。
- **\`note\`（自由文本注释，≤240 字，强烈建议填写）说明这条偏移指代什么——什么在移动/被影响**。它不绑定任何领域词表：可以是"玩家被击退的方向""镜头推进方向""物体移动路径""角色被拉向的位置"等任何创作者想表达的意思；画布、Markdown、SVG、工具输出都会带上它；缺少 \`note\` 时 \`validate\` 会给提醒。
- 箭头从该标注的锚点指到 \`anchor + (dx, dy)\`；距离 = \`hypot(dx,dy)\`；它**只属于这一条标注**，随标注移动/删除/复制；零向量等于没有偏移。
- 单位换算：格距离 = 距离 / 平均格宽；文本里的方向是八方向名（右/右下/下/…）。

## 7. 箭头连线 / Arrow links (\`board.links[]\`) — 语义自由配置

\`\`\`json
{
  "id": "l-xxxx", "from": "a-1", "to": "a-2",
  "label": "会追向", "description": "示例关系说明",
  "color": "#ffd166", "bidirectional": false, "dashed": false,
  "physical": true, "waypoints": [{ "x": 120, "y": 80 }],
  "author": "manual", "createdAt": "…", "updatedAt": "…"
}
\`\`\`

- \`from\` / \`to\` 是标注 id（必须存在且不能相同）；**一个标注可以指向多个标注，也可以被多个标注指向**（多进多出）。
- \`label\` 是**自由配置的语义/关系名**（连起来是什么意思，如 会追向 / 掉落于 / 由它解锁；空则显示「关联」）；\`description\` 是详细说明（为什么、条件）。
- \`color\` 为 \`#rrggbb\`；\`bidirectional\` 双向箭头；\`dashed\` 虚线；\`physical\`（默认 true）：是否在地图上画物理箭头，false 表示只在箭头图谱/列表中显示该引用关系；\`waypoints\`：物理箭头的折点数组（直线分段，\`[{x,y}]\`），空数组/null 无折点。删除标注会级联删除与它相连的箭头。
- 与偏移的区别：偏移是单条标注的向量指示；箭头连线连接两条标注、表达关系。

## 8. 校验规则（插件 validate 会检查，脚本编辑也请遵守）

错误（必须修正）：
- 未知 category；必填字段缺失；select 值不在 options 里；number 越界/不是数字；boolean 不是布尔；未知字段 key（会忽略）。
- 形状几何不合法（坐标不是数字、rect/ellipse 尺寸 ≤0、polygon <3 点、未知 kind 等）。
- 颜色不是 #rgb/#rrggbb；layer 不存在；标注 id 重复；type 与 shape.kind 不一致。
- offset 非法（零向量作为 warning）。
- parentId / 子区域：父区域不存在、不是区域形状、自引用或循环。
- timelines：条目引用的标注不存在、同一条时间轴重复引用同一标注、start<0、duration<=0、regionId 不存在或不是区域形状；关联区域后引用非子级标注但未设 external:true；引用关联区域自身。
- references：缺少 project、引用自身、重复引用同一标注板。
- links：id 重复、from/to 缺失或不存在、from==to、颜色不是 #rrggbb、waypoints 不是 {x,y} 数组。
提醒（不影响通过）：时间轴为空；内部标注被标记 external:true；被引用的标注板不存在；箭头 label 与 description 都为空；offset 为该方向零向量；offset 缺少 \`note\`；子标注锚点不在父区域范围内；physical=false 却带折点。

## 9. 没有插件时怎么改 / Editing without the plugin

- 直接编辑 \`board.json\`（保留 \`schema: "plane-annot/1"\`、\`id\`、\`meta.revision\` 可自增），遵守上面的字段与校验规则；改完把 zip 重新打包即可。
- 用 \`extensions.resolved.json\` 解读 \`props\`；如果新增类别/字段，请在 \`extensions/<name>.json\` 里按扩展格式添加并在 board 的 \`extension\` 指向它（或把字段加到现有扩展文件里）。
- 坐标一律用原图像素；背景图在 \`images/\`，\`board.canvas.background = {type:"image", src:"images/xxx.png", opacity, visible}\`。
- 子区域：给标注加 \`parentId\`（父标注必须是 rect/ellipse/polygon 区域），坐标仍写全局像素；\`summary.txt\`/Markdown 的「区域层级」与每条标注的「所属父区域 / 子标注」字段可以直接读出层级。插件里可进入子区域继续详细标注（含子区域、说明、字段、时间轴、偏移、箭头连线）。
- 时间轴：编辑 \`board.timelines\`（显式条目引用 annotationId + start/duration/note）；\`board.references\` 列出被引用的其它标注板（修改前可读取参考板文件或询问其项目内容）。
- 与插件交互：导入后可用 \`plane_annot action=summary\`、\`validate\`、\`timeline\`、\`list_links\`、\`export\` 等核对；插件安装方式见仓库 README。

## 10. 本包文件 / Files in this bundle

${manifest.files.map(f => `- \`${f.path}\` (${f.bytes} bytes, sha256 ${f.sha256.slice(0, 12)}…)`).join('\n')}

## 11. English quick reference

- Coordinates: pixels, origin top-left, x right, y down; grid ${ext.grid ? `${ext.grid.cellWidth}×${ext.grid.cellHeight}px` : 'not defined'}.
- \`annotations[]\`: \`id, category, type, shape, title, description, tags[], color, layer, props, offset?{dx,dy,note}, parentId?\` (parentId points to an area annotation id = nested inside that sub-region; coordinates stay global pixels; children follow a parent's pure translation and are cascade-deleted with the parent).
- \`links[]\`: directed arrows between two annotation ids; \`label\` = free-form relation meaning, \`description\` = details; \`physical\` (default true; false = graph/list only) and \`waypoints:[{x,y}]\` (straight-segment bend points) optional; multiple outgoing/incoming links per annotation are allowed.
- \`offset\`: per-annotation vector \`{dx,dy,note?}\` from the annotation anchor (0°=right, 90°=down); \`note\` is free text saying what the offset means / what moves (generic — any wording; shown in canvas, exports and tool output; missing note produces a validation reminder).
- Timelines: \`board.timelines[]\` are independent; each has explicit items \`{annotationId,start,duration,note,external?}\`. When \`regionId\` is set, only annotations inside that region (recursively: internal annotations and their nested sub-region descendants via parentId/geometry) may be referenced by default; non-descendant annotations require \`external:true\` (external reference); the region itself cannot be an item. Legacy annotation time/timelineRegion is migrated on read.
- References: \`board.references[]\` = \`{id,project,note}\` — other annotation boards to read as reference before modifying this board.
- Props values are decoded via \`extensions.resolved.json\` (category fields; select stores option value, use option label for display).
- No plugin needed: read \`summary.txt\` / \`board.json\` / \`extensions.resolved.json\` / \`${exportNames[0] ?? 'exports'}${exportNames.length > 1 ? '…' : ''}\`. With the plugin: import the bundle zip and use \`plane_annot\`.
`
}

function buildBundleReadme({ board, ext, manifest, exportNames }) {
  const c = manifest.board.stats
  return `# ${board.title || board.id} — 标注板压缩包

本压缩包由 **dsh-plane-annot（平面标注）** 导出，包含标注板全部数据、背景图、扩展定义和可读文档。

- 标注板：\`${board.id}\`（${board.title || '未命名'}）
- 画布：${board.canvas.width}×${board.canvas.height} px；扩展：\`${ext.id}\`（${ext.name}）
- 统计：${c.annotations} 条标注、${c.links} 条箭头连线、${c.timelines} 条时间轴、${c.timelineItems} 个时间轴条目、${c.references} 个引用标注板

## 内容

- \`board.json\` — 唯一事实源（明文 JSON）
- \`extensions.resolved.json\` — 合并后的扩展（类别、字段、下拉选项的显示名）
- \`summary.txt\` — 标注板全文摘要（标注/属性/时间轴/箭头）+ 扩展说明
- \`AGENT_GUIDE.md\` — 给 AI agent 的双语阅读与编辑指南（没有安装插件也能读懂）
- \`manifest.json\` — 文件清单、sha256、统计
- \`images/\` — 背景图（如果有）
- \`extensions/\` — 项目自定义扩展（如果有）
- \`exports/\` — ${exportNames.length > 0 ? exportNames.map(n => `\`${n}\``).join('、') : '（暂无导出）'}

## 怎么用

- **没装插件的人 / AI**：先读 \`summary.txt\` 或 \`AGENT_GUIDE.md\`；机器可读数据在 \`board.json\` + \`extensions.resolved.json\`。
- **装了 dsh-plane-annot 插件**：在「平面标注」页面点「导入压缩包」，或让 AI 调 \`plane_annot action=import_bundle path=<本zip>\`；导入后会得到一个新项目，可继续编辑、查看箭头图谱、再次导出。
`
}

function standaloneExtensionDef(ext) {
  return {
    id: ext.id,
    name: ext.name,
    description: ext.description ?? '',
    extends: null,
    grid: ext.grid ?? undefined,
    palette: ext.palette ?? undefined,
    categories: (ext.categories ?? []).map(c => ({
      id: c.id,
      name: c.name,
      color: c.color,
      glyph: c.glyph,
      defaultShape: c.defaultShape,
      description: c.description ?? '',
      ...(c.role ? { role: c.role } : {}),
      fields: (c.fields ?? []).map(f => {
        const out = { key: f.key, label: f.label, type: f.type, default: f.default, required: f.required === true }
        if (f.placeholder !== undefined) out.placeholder = f.placeholder
        if (f.min !== undefined) out.min = f.min
        if (f.max !== undefined) out.max = f.max
        if (f.step !== undefined) out.step = f.step
        if (f.type === 'select') out.options = (f.options ?? []).map(o => ({ value: o.value, label: o.label }))
        return out
      }),
    })),
  }
}

/** Build the bundle zip buffer for a stored project. */
export function exportBundleBuffer(store, project) {
  if (!store.hasProject(project)) return { ok: false, error: `项目不存在：${project}` }
  const board = store.loadBoard(project)
  const extInfo = store.extensionForBoard(project, board)
  const ext = extInfo.merged
  const projectDir = store.projectDir(project)
  const warnings = []
  const exportedAt = new Date().toISOString()
  const files = [] // {path (relative to bundle base folder), data (Buffer)}

  const add = (rel, content) => {
    const safe = safeEntryName(rel)
    files.push({ path: safe, data: Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8') })
  }

  // board.json
  add('board.json', `${JSON.stringify(board, null, 2)}\n`)

  // merged extension snapshot
  const resolvedExt = {
    schema: 'plane-annot-extension/1',
    chain: ext.chain ?? [ext.id],
    id: ext.id,
    name: ext.name,
    description: ext.description ?? '',
    grid: ext.grid ?? null,
    boardGrid: board.grid ?? null,
    palette: ext.palette ?? [],
    categories: ext.categories ?? [],
  }
  add('extensions.resolved.json', `${JSON.stringify(resolvedExt, null, 2)}\n`)

  // project-local extension files
  const extDir = path.join(projectDir, 'extensions')
  const projectExtFiles = fs.existsSync(extDir)
    ? fs.readdirSync(extDir).filter(n => n.toLowerCase().endsWith('.json') && fs.statSync(path.join(extDir, n)).isFile()).sort()
    : []
  const localExtIds = new Set()
  for (const name of projectExtFiles) {
    const full = path.join(extDir, name)
    try {
      const raw = JSON.parse(fs.readFileSync(full, 'utf8'))
      if (typeof raw?.id === 'string') localExtIds.add(raw.id)
    } catch { /* copied verbatim; import will validate */ }
    add(`extensions/${name}`, fs.readFileSync(full))
  }
  // make custom/global extensions portable: when the extension chain is not fully builtin/project-local,
  // ship the resolved definition as a standalone project extension for this board.
  let needOverride = false
  try {
    const map = typeof store.extensionMap === 'function' ? store.extensionMap(project) : new Map()
    const chain = Array.isArray(ext.chain) && ext.chain.length > 0 ? ext.chain : [ext.id]
    const builtinDir = String(store.builtinExtDir ?? '')
    for (const cid of chain) {
      if (cid === 'generic') continue // fixed base template is built into the plugin
      const def = map.get(cid)
      if (!def) { needOverride = true; break }
      if (def.base === true) continue
      const src = String(def.source ?? '')
      if (builtinDir !== '' && src.startsWith(builtinDir)) continue
      if (localExtIds.has(cid)) continue
      needOverride = true
      break
    }
  } catch { needOverride = true }
  if (needOverride) {
    const def = standaloneExtensionDef(ext)
    add(`extensions/bundle-${ext.id}.json`, `${JSON.stringify(def, null, 2)}\n`)
    warnings.push(`扩展 ${ext.id} 不是内置扩展，已附带可移植的独立定义 extensions/bundle-${ext.id}.json`)
  }

  // images (all files under images/)
  let hasImages = false
  for (const f of walkFiles(path.join(projectDir, 'images'))) {
    hasImages = true
    add(`images/${f.rel}`, fs.readFileSync(f.full))
  }
  if (board.canvas.background.type === 'image' && board.canvas.background.src !== '') {
    const srcRel = String(board.canvas.background.src).replace(/\\/g, '/').replace(/^\.?\//, '')
    if (!files.some(f => f.path === srcRel)) {
      warnings.push(`背景图缺失：${board.canvas.background.src}（导出包中不包含该文件）`)
    }
  }

  // documents & exports
  const summaryText = `${boardSummary(board, ext)}\n\n${'='.repeat(60)}\n${'扩展定义（完整字段与选项）'}\n${'='.repeat(60)}\n${extensionText(ext, { full: true })}\n`
  add('summary.txt', summaryText)
  add(`exports/${project}.md`, exportMarkdown(board, ext))
  const svgBoard = {
    ...board,
    canvas: {
      ...board.canvas,
      background: {
        ...board.canvas.background,
        src: board.canvas.background.type === 'image' && board.canvas.background.src !== '' && !/^[a-z]+:/i.test(board.canvas.background.src)
          ? `../${board.canvas.background.src}`
          : board.canvas.background.src,
      },
    },
  }
  add(`exports/${project}.svg`, exportSvg(svgBoard, ext))

  const stats = boardCounts(board)
  const manifest = {
    format: BUNDLE_FORMAT,
    generator: { name: 'dsh-plane-annot', version: PLUGIN_VERSION, exportedAt },
    board: {
      id: board.id,
      title: board.title,
      description: board.description ?? '',
      extension: ext.id,
      revision: board.meta?.revision ?? 0,
      canvas: { width: board.canvas.width, height: board.canvas.height },
      stats,
    },
    readingOrder: [
      'AGENT_GUIDE.md',
      'summary.txt',
      'board.json',
      'extensions.resolved.json',
      `exports/${project}.md`,
      ...(hasImages ? ['images/'] : []),
    ],
    files: [] // filled below (manifest.json itself is not listed)
  }
  manifest.files = files.map(f => ({ path: f.path, bytes: f.data.length, sha256: sha256(f.data) }))
  const guide = buildAgentGuide({
    board, ext, manifest, hasImages,
    exportNames: [`exports/${project}.md`, `exports/${project}.svg`, 'summary.txt'],
  })
  add('AGENT_GUIDE.md', guide)
  add('README.md', buildBundleReadme({ board, ext, manifest, exportNames: [`${project}.md`, `${project}.svg`, 'summary.txt'] }))
  manifest.files = files.map(f => ({ path: f.path, bytes: f.data.length, sha256: sha256(f.data) }))
  add('manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)

  files.sort((a, b) => a.path.localeCompare(b.path))
  const entries = files.map(f => ({ name: `${safeProjectId(board.id) || 'board'}/${f.path}`, data: f.data }))
  const buffer = createZip(entries)
  return {
    ok: true,
    buffer,
    filename: `${safeProjectId(board.id) || 'board'}-bundle.zip`,
    project: board.id,
    manifest,
    files: files.map(f => ({ path: f.path, bytes: f.data.length })),
    warnings,
  }
}

/** Write the bundle zip into <project>/exports/<id>-bundle.zip. */
export function exportBundleFile(store, project) {
  const r = exportBundleBuffer(store, project)
  if (!r.ok) return r
  const dir = path.join(store.projectDir(project), 'exports')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, r.filename)
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, r.buffer)
  fs.renameSync(tmp, file)
  return { ...r, file, relPath: `exports/${r.filename}`, bytes: r.buffer.length }
}

function detectBundleBase(entries) {
  const candidates = []
  for (const e of entries) {
    const name = e.name
    if (name === 'board.json') candidates.push('')
    else if (name.endsWith('/board.json') && name.split('/').length === 2) candidates.push(name.slice(0, -'board.json'.length))
  }
  if (candidates.length === 0) return null
  candidates.sort((a, b) => a.length - b.length)
  return candidates[0]
}

/** Import a bundle zip buffer as a NEW project (transactional: staging folder renamed into place on success). */
export function importBundleBuffer(store, buffer, { project = null, overwrite = false } = {}) {
  let entries
  try {
    entries = readZip(buffer)
  } catch (error) {
    return { ok: false, errors: [error instanceof Error ? error.message : String(error)] }
  }
  const byName = new Map(entries.map(e => [e.name, e]))
  const base = detectBundleBase(entries)
  if (base === null) return { ok: false, errors: ['压缩包里没有找到 board.json（不是平面标注压缩包）'] }
  const manifestEntry = byName.get(`${base}manifest.json`)
  let manifest = null
  if (manifestEntry) {
    try {
      manifest = JSON.parse(manifestEntry.data.toString('utf8'))
    } catch {
      return { ok: false, errors: ['bundled manifest.json 不是合法 JSON'] }
    }
    if (typeof manifest?.format !== 'string' || !manifest.format.startsWith('plane-annot-bundle/')) {
      return { ok: false, errors: [`不支持的压缩包格式：${String(manifest?.format)}（需要 plane-annot-bundle/1）`] }
    }
  }
  // verify sha256 for listed files
  const warnings = []
  if (manifest && Array.isArray(manifest.files)) {
    for (const f of manifest.files) {
      if (typeof f?.path !== 'string') continue
      let safe
      try { safe = safeEntryName(f.path) } catch { return { ok: false, errors: [`manifest 文件路径不合法：${f.path}`] } }
      const entry = byName.get(`${base}${safe}`)
      if (!entry) {
        if (safe === 'board.json') return { ok: false, errors: ['压缩包缺少 board.json'] }
        warnings.push(`manifest 列出的文件在压缩包中缺失：${safe}`)
        continue
      }
      if (typeof f.sha256 === 'string' && sha256(entry.data) !== f.sha256) {
        return { ok: false, errors: [`文件校验失败（sha256 不符）：${safe}`] }
      }
    }
  }
  const boardEntry = byName.get(`${base}board.json`)
  if (!boardEntry) return { ok: false, errors: ['压缩包缺少 board.json'] }
  let boardRaw
  try {
    boardRaw = JSON.parse(boardEntry.data.toString('utf8'))
  } catch {
    return { ok: false, errors: ['board.json 不是合法 JSON'] }
  }
  if (typeof boardRaw !== 'object' || boardRaw === null) return { ok: false, errors: ['board.json 内容不是对象'] }

  // target project id
  const der = safeProjectId(project || manifest?.board?.id || boardRaw.id || (base ? base.split('/').pop() : '') || 'imported-board') || 'imported-board'
  const validId = (id) => /^[A-Za-z0-9\u4e00-\u9fa5._-]{1,64}$/.test(id) && id !== '.' && id !== '..'
  let targetId
  if (typeof project === 'string' && project.trim() !== '') {
    targetId = project.trim()
    if (!validId(targetId)) return { ok: false, errors: [`项目 id 不合法：${targetId}（只允许字母数字、中文、_ - .，不能含路径分隔符）`] }
    if (store.hasProject(targetId) && overwrite !== true) {
      return { ok: false, errors: [`项目已存在：${targetId}（换一个 project id，或传 overwrite=true 覆盖）`] }
    }
  } else {
    targetId = der
    if (!validId(targetId)) targetId = 'imported-board'
    if (store.hasProject(targetId)) {
      let n = 1
      let cand = `${targetId}-imported`
      while (store.hasProject(cand)) { n += 1; cand = `${targetId}-imported-${n}`; if (n > 200) return { ok: false, errors: [`找不到可用的项目 id（${targetId} 及 -imported 系列都已存在）`] } }
      targetId = cand
    }
  }

  const stagingId = `import-tmp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  let stagingDir = null
  const cleanup = () => {
    try {
      if (stagingDir && fs.existsSync(stagingDir)) fs.rmSync(stagingDir, { recursive: true, force: true })
    } catch { /* best effort */ }
  }
  try {
    const created = store.createProject({
      project: stagingId,
      title: typeof boardRaw.title === 'string' && boardRaw.title.trim() !== '' ? boardRaw.title : targetId,
      description: typeof boardRaw.description === 'string' ? boardRaw.description : '',
      extension: 'generic', // staging instance; the board extension is restored from the bundle below
      width: Math.max(1, Number(boardRaw.canvas?.width) || 1280),
      height: Math.max(1, Number(boardRaw.canvas?.height) || 720),
    })
    if (!created.ok) return { ok: false, errors: [created.error] }
    stagingDir = store.projectDir(stagingId)
    // extensions
    for (const e of entries) {
      if (!e.name.startsWith(`${base}extensions/`)) continue
      const rel = e.name.slice(`${base}extensions/`.length)
      if (rel === '' || rel.includes('/')) continue
      if (!rel.toLowerCase().endsWith('.json')) continue
      fs.writeFileSync(path.join(stagingDir, 'extensions', rel), e.data)
    }
    // images
    for (const e of entries) {
      if (!e.name.startsWith(`${base}images/`)) continue
      const rel = safeEntryName(e.name.slice(`${base}images/`.length))
      const dest = path.join(stagingDir, 'images', ...rel.split('/'))
      if (!dest.startsWith(path.join(stagingDir, 'images') + path.sep)) return { ok: false, errors: [`图片路径越界：${e.name}`] }
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.writeFileSync(dest, e.data)
    }
    // write board.json first (extension resolution reads project extensions only when board.json exists)
    store.saveBoard(stagingId, { ...boardRaw, id: stagingId, meta: { ...(boardRaw.meta ?? {}), revision: 0 } })
    const norm = store.normalizeBoardAnnotations(stagingId, store.loadBoard(stagingId))
    if (!norm.ok) {
      cleanup()
      return { ok: false, errors: norm.errors }
    }
    const candidate = norm.board
    candidate.id = stagingId
    // background sanity
    if (candidate.canvas.background.type === 'image') {
      const src = String(candidate.canvas.background.src || '').replace(/\\/g, '/').replace(/^\.?\//, '')
      const bgOk = src !== '' && fs.existsSync(path.join(stagingDir, ...src.split('/')))
      if (!bgOk) {
        warnings.push(`背景图不在压缩包里：${candidate.canvas.background.src || '(空)'}，已清空背景引用`)
        candidate.canvas.background = { type: 'none', src: '', opacity: candidate.canvas.background.opacity ?? 1, visible: candidate.canvas.background.visible !== false }
      }
    }
    // move staging dir into its final project folder
    const finalDir = store.projectDir(targetId)
    if (fs.existsSync(finalDir)) {
      if (overwrite !== true) {
        cleanup()
        return { ok: false, errors: [`项目已存在：${targetId}（换一个 project id，或传 overwrite=true 覆盖）`] }
      }
      fs.rmSync(finalDir, { recursive: true, force: true })
    }
    fs.renameSync(stagingDir, finalDir)
    stagingDir = null
    const saved = store.saveBoard(targetId, { ...candidate, id: targetId, meta: { ...(candidate.meta ?? {}), revision: 0, createdAt: candidate.meta?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString() } })
    store.exportBoard(targetId, 'markdown')
    store.exportBoard(targetId, 'svg')
    const board = store.loadBoard(targetId)
    return {
      ok: true,
      project: targetId,
      board,
      manifest,
      warnings,
      stats: boardCounts(board),
    }
  } catch (error) {
    cleanup()
    return { ok: false, errors: [error instanceof Error ? error.message : String(error)] }
  }
}
