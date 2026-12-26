/**
 * One agent tool, `plane_annot`: AI-readable read/write/export over the same
 * plane-annotation store the sidebar page edits. Every action is JSON in,
 * human/AI-readable text out (plus structured fields on the result).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { exportBundleFile, importBundleBuffer } from './bundle.js'
import {
  extensionText,
  annotationText,
  boardSummary,
  describeShape,
  normalizeExtension,
  mergeExtensions,
  normalizeShape,
  normalizeColor,
  normalizeOffset,
  normalizeTime,
  normalizeLink,
  normalizeTimeline,
  normalizeReference,
  referencesText,
  linkText,
  offsetText,
  timeText,
  timelineView,
  timelineText,
  timelineScopeCheck,
  timelineRegionHierarchy,
  isAreaShape,
  shapeAnchor,
  pointInShape,
  toGrid,
  fromGrid,
  SHAPE_KINDS,
} from './schema.js'

function text(value) {
  return [{ type: 'text', text: value }]
}

const OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  properties: {
    ok: { type: 'boolean' },
    action: { type: 'string' },
    message: { type: 'string' },
  },
  required: ['ok', 'action', 'message'],
}

const ACTIONS = [
  'list_projects',
  'create_project',
  'get_board',
  'summary',
  'timeline',
  'list_annotations',
  'get_annotation',
  'add_annotation',
  'add_annotations',
  'update_annotation',
  'delete_annotation',
  'clear_annotations',
  'add_timeline',
  'update_timeline',
  'delete_timeline',
  'add_timeline_item',
  'update_timeline_item',
  'remove_timeline_item',
  'list_references',
  'add_reference',
  'update_reference',
  'delete_reference',
  'list_links',
  'add_link',
  'update_link',
  'delete_link',
  'set_background',
  'update_board',
  'list_extensions',
  'add_extension',
  'validate',
  'export',
  'export_bundle',
  'import_bundle',
  'convert_coords',
]

const ACTION_HELP = [
  '平面标注（dsh-plane-annot）：通用的、AI 可读的二维平面标注板——可以垫一张背景图，用区域（矩形/多边形/椭圆）、划线/折线/连线箭头、点位来标注，每条标注都有标题、说明、标签和扩展自定义属性。数据就是项目文件夹里明文可读的 board.json；人工在侧边栏「平面标注」页面绘制，AI 用本工具读写同一份数据；基础模板 generic 固定包含 8 个类别（区域/多边形/椭圆/路线/连线/点位/笔记/时间轴区域）且始终可用；扩展模板在基础模板上追加类别与字段，可用 add_extension 注册。',
  'action=list_projects：列出 rootDir 下所有标注板（id、标题、画布尺寸、标注数、扩展、更新时间）。',
  'action=create_project：新建空白标注板实例（project 项目 id、title、description、extension=模板 id（默认 generic 基础模板，或已注册的扩展模板）、image 本地背景图路径、width/height）。实例创建时会把所选模板定义快照到项目 extensions/，之后模板变化不影响已有实例。',
  'action=get_board：返回完整标注概览文本（画布、扩展、类别统计、全部标注的形状/说明/属性）；format=json 时返回原始 JSON 摘要。',
  'action=summary：同 get_board 的可读文本（支持 category/layer/tag/query 过滤）。',
  'action=timeline：查看时间轴——每条时间轴按 start 排序列出被显式引用的标注（[start → end]（时长）标题/类别/时间轴说明/偏移/总时长；外部引用会标注「外部引用」）；可用 id 只看某条时间轴。',
  '时间轴是独立数据（board.timelines），不按区域几何自动包含标注：只包含用户显式引用的那部分标注（可附带每条的说明 note）。时间轴可选一个 regionId 关联区域；关联区域后默认只能引用该区域内部的标注（区域内部标注及其子区域内部标注，逐层嵌套；层级由 parentId 与几何包含决定）——非子级标注必须设置条目 external:true（外部引用）才能引用；关联区域本身不能作为条目。',
  'action=add_timeline：创建时间轴（title、description?、color?、regionId? 可选关联区域、items?: [{annotationId,start,duration,note?,external?}]）；关联区域时 items 里的外部标注需带 external:true。',
  'action=update_timeline：修改时间轴（id + patch:{title,description,color,regionId,items}；只改给的字段；只改 regionId 时会按新区域自动重算已有条目的内部/外部标记）。',
  'action=delete_timeline：删除时间轴（只删时间轴，不删被引用的标注）。',
  'action=add_timeline_item：把某个标注引用进时间轴（timelineId、annotationId、start?（缺省接在末尾）、duration?（默认 3 秒）、note? 时间轴说明、external? 是否外部引用（默认 false；关联区域后非子级标注必须 true））。',
  'action=update_timeline_item：修改时间轴条目（timelineId、itemId 或 annotationId、patch:{start,duration,note,annotationId,external}）。',
  'action=remove_timeline_item：从时间轴移除条目（不删标注；timelineId、itemId 或 annotationId）。',
  'action=list_references：列出标注板引用（引用了哪些其它标注板作为修改参考）。',
  'action=add_reference：引用另一个标注板（target=被引用标注板项目 id、note=说明；修改本板前可参考该标注板；不能引用自身或重复引用）。',
  'action=update_reference：修改引用（id + patch:{project,note}）。',
  'action=delete_reference：删除引用（id）。',
  'action=list_annotations：按 category/layer/tag/query/type 过滤列出标注；每条含 id、标题、类别、形状（像素+格坐标）、说明、属性。',
  'action=get_annotation：读取单条标注（id）。',
  'action=add_annotation：新增一条标注——annotation:{id?（可选，唯一 id）, category, shape, title, description, tags, props, color, layer}；shape 支持 point{x,y}、line{x1,y1,x2,y2,arrow?}、polyline{points:[[x,y],...],arrow?}、rect{x,y,w,h}、ellipse{cx,cy,rx,ry}、polygon{points:[[x,y],...]}（也可把 x/y/x1..y2/w/h/points 等几何字段直接写在 annotation 顶层）。props 按扩展类别 fields 填写（缺省自动补默认值，必填/选项/数字范围会校验）。',
  '公共可选属性（任意类别/任意标注都可用，add/update 时直接写在 annotation/patch 对象里）：⓪ parentId（子区域标注 / sub-region）——指向一个区域形状（rect/ellipse/polygon）标注的 id，使本条标注成为该区域的子标注，可嵌套多层；子标注坐标仍是地图全局像素，时间轴/偏移/箭头连线/props 等能力照常可用；父区域必须保持区域形状、不能指向自身或循环；拖动/平移父区域时后代跟随移动，删除父区域会级联删除全部后代与相关箭头；传 null 移除。① offset（偏移方向指示，任意标注/任意场景通用）——{"dx":48,"dy":-24,"note":"玩家被击退的方向"} 或 {"distance":64,"angle":-90,"note":"..."}（像素；角度单位为度，0=右、90=下、顺时针；从标注锚点画箭头表示"往哪边移动多少"；**note** 是自由文本注释，说明这条偏移指代什么/什么在移动或被影响，如"玩家被击退的方向""镜头推进方向""物体移动路径"——画布、Markdown、SVG 与 AI 输出都会带上；缺 note 时 validate 会给提醒）；传 null 移除。② time（时间轴维度）——{"start":0.8,"duration":5}（秒；start≥0、duration>0）或 [0.8,5]；当标注落在时间轴区域内时进入该区域的时间轴；传 null 移除。③ timelineRegion（时间轴区域）——true 时该标注（必须是 rect/ellipse/polygon 区域形状）成为时间轴区域，锚点落在区域内的标注获得时间轴维度（归属最小的包含区域）；浏览器里新建/拖入区域内的标注会自动分配 time，AI 写入时若未给 time 会显示为「未设置时间」（可用 update_annotation 设 time，或在网页时间轴面板点「自动排时间」）；类别 role=timeline_region 的新标注默认 timelineRegion=true（例如 timeline_zone 类别）；传 false 移除。',
  'action=add_annotations：批量新增（annotations 数组，字段同 add_annotation 的 annotation），适合一次铺完整张地图；返回每条结果与失败原因。父区域+子标注可在同一次批量里创建：先写父项并给父项一个唯一 id（annotation.id，可选；字母数字/中文开头、允许 . _ -），后面子项的 parentId 引用它（按数组顺序处理，父项必须在子项之前）。',
  'action=update_annotation：按 id 修改（patch 可含 title/description/category/shape/tags/props/color/layer；props 会与旧值合并）。',
  'action=delete_annotation：按 id 删除（若删除的是父区域，会级联删除全部子标注与相关箭头）；action=clear_annotations：清空（可给 category/layer 过滤；都不给时必须 confirm=true；父标注被过滤掉时其孤儿子标注也会一并删除）。删除标注会同时删除与它相连的箭头。',
  'action=list_links：列出箭头连线（任意两个标注之间的箭头，语义自由配置）；可按 from / to / query 过滤；每条含 id、from、to、label（语义）、description（说明）、bidirectional、dashed、color。',
  'action=add_link：新增箭头连线——link:{from:"起点标注id", to:"终点标注id", label:"语义（连起来是什么意思，自由填写，如 会追向/掉落于/由它解锁）", description:"详细说明", bidirectional:false, dashed:false, color:"#ffd166", physical:true（是否在地图上画物理箭头；false 只在箭头图谱/列表里）, waypoints:[{x,y}...]（物理箭头折点，可选）}；也可把 from/to/label/description/bidirectional/dashed/color 直接放在顶层参数。from 与 to 必须是已存在的标注 id 且不能相同。',
  'action=update_link：按 id 修改箭头（patch 可含 from/to/label/description/bidirectional/dashed/color/physical/waypoints；只改给的字段；waypoints:null 清除折点）。',
  'action=delete_link：按 id 删除箭头（只删连线，不删标注）。',
  'action=set_background：给项目设置/更换背景图（image=本地图片路径；会自动复制进项目 images/，并按图片像素尺寸设置画布宽高，除非同时给 width/height）。',
  'action=update_board：改标题/描述/扩展/网格/画布尺寸（patch:{title,description,extension,grid,width,height}）。',
  'action=list_extensions：列出模板（基础模板 generic 固定 8 类别 + 扩展模板）；给 project 或 extension 时附带合并后的完整类别/字段定义（含继承与固定基础类别）；detail=true 附带每个 select 字段的全部选项。',
  'action=add_extension：注册扩展模板（extensionDef 为模板 JSON；带 project 写到项目 extensions/，不带写到全局模板库 rootDir/extensions/）。模板自动继承固定的基础模板 generic（8 个类别始终存在；同名基础类别只能追加新字段），可 extends 其他模板，并用 categories[{id,name,color,glyph,defaultShape,description,fields[{key,label,type(text|textarea|number|boolean|select|color),default,required,min,max,options}]}] 追加自己的类别与字段（如怪物、道具）；id generic 保留给基础模板，不能覆盖或删除。',
  'action=validate：按当前扩展校验整块标注板——类别、形状几何（normalizeShape）、必填/select 选项/数字 min-max、颜色、图层、id 重复、offset 数值、parentId（父区域存在、区域形状、非自身、无循环）、时间轴（条目引用标注存在、不重复、regionId 为区域形状、关联区域后非子级标注必须 external:true 且不能引用区域自身）、引用（被引用的标注板存在且非自身）、箭头端点存在且非自连/不重复、physical/waypoints；返回错误清单与提醒（例如时间轴为空、引用标注板缺失、箭头语义为空、偏移缺少 note 说明、子标注锚点不在父区域范围内，提醒不算失败）。',
  'action=export：导出文件到项目 exports/（format=markdown|svg|json|summary），返回写入的文件路径。',
  'action=export_bundle：把整个标注板导出为可移植压缩包 exports/<project>-bundle.zip——包含 board.json、images/ 背景图、extensions/ 与 extensions.resolved.json、exports/*.md|svg、summary.txt，以及给没有安装本插件的 AI agent 阅读的 AGENT_GUIDE.md（双语完整字段说明）与 README.md、manifest.json（文件清单+sha256）。',
  'action=import_bundle：导入压缩包为新项目（path=zip 路径；project 可选，指定已存在的项目需 overwrite=true；不给 project 时自动用压缩包里的 id，重名自动加 -imported 后缀）。导入后可用 get_board/summary/validate 等继续阅读与编辑；压缩包会校验 sha256 与标注板合法性。',
  'action=convert_coords：像素↔格坐标换算（x,y 或 tileX,tileY；格宽高取项目扩展的 grid，默认 16×16；角点像素 = 格×格宽，格中心像素 = (整数格+0.5)×格宽，像素→格 = 像素/格宽）。',
  '坐标约定：像素原点左上、x 向右、y 向下；带 grid 的扩展（如 16px=1格）形状说明里会同时给出「格」坐标。',
].join('\n')

const ANNOTATION_DOC = 'annotation 对象：{"category":"类别id","shape":{"kind":"point|line|polyline|rect|ellipse|polygon",...},"title":"标题","description":"详细说明","tags":["标签"],"props":{扩展字段},"color":"#rrggbb","layer":"图层id"}。也可把几何直接写顶层：点用 x,y；线用 x1,y1,x2,y2；矩形用 x,y,w,h；椭圆用 cx,cy,rx,ry；折线/多边形用 points:[[x,y],...]。公共可选字段：offset（偏移方向指示 {dx,dy} 或 {distance,angle}）、time（时间轴 {start,duration} 秒）、timelineRegion（true=作为时间轴区域，仅区域形状）。'

export function createTools({ store }) {
  return [
    {
      name: 'plane_annot',
      description: ACTION_HELP,
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['action'],
        properties: {
          action: { type: 'string', enum: ACTIONS, description: '操作类型，见工具说明。' },
          project: { type: 'string', description: '项目 id（rootDir 下的文件夹名；例如 my-map）。create_project 时为新 id。' },
          title: { type: 'string', description: 'create_project 的项目标题。' },
          description: { type: 'string', description: 'create_project 的项目说明。' },
          image: { type: 'string', description: 'create_project / set_background 用：本地背景图片路径（绝对路径或相对当前工作目录）。' },
          width: { type: 'number', description: 'create_project / set_background / update_board：画布宽度（像素）。' },
          height: { type: 'number', description: 'create_project / set_background / update_board：画布高度（像素）。' },
          extension: { type: 'string', description: 'create_project / update_board：模板 id（默认 generic 基础模板，或已注册的扩展模板 id）。' },
          extensionDef: { type: 'object', additionalProperties: true, description: 'add_extension 用：扩展 JSON 定义（id、name、description、extends、grid、palette、categories）。' },
          annotation: { type: 'object', additionalProperties: true, description: `add_annotation 用。${ANNOTATION_DOC}` },
          annotations: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'add_annotations 用：annotation 对象数组。' },
          id: { type: 'string', description: 'get_annotation / update_annotation / delete_annotation 的标注 id。' },
          patch: { type: 'object', additionalProperties: true, description: 'update_annotation / update_board 用：要修改的字段。' },
          category: { type: 'string', description: 'list_annotations / summary / clear_annotations 的类别过滤。' },
          layer: { type: 'string', description: 'list_annotations / summary / clear_annotations 的图层过滤。' },
          tag: { type: 'string', description: 'list_annotations / summary 的标签过滤。' },
          query: { type: 'string', description: 'list_annotations / summary 的关键词过滤（标题、说明、属性）。' },
          type: { type: 'string', enum: SHAPE_KINDS, description: 'list_annotations 的形状类型过滤。' },
          format: { type: 'string', enum: ['markdown', 'svg', 'json', 'summary'], description: 'get_board / export 的输出格式（get_board 支持 summary/json；export 支持 markdown/svg/json/summary）。' },
          detail: { type: 'boolean', description: 'list_extensions：true 时附带每个 select 字段的全部选项。' },
          confirm: { type: 'boolean', description: 'clear_annotations 清空全部（未给 category/layer）时必须为 true。' },
          offset: { type: 'object', additionalProperties: true, description: '偏移方向指示（任意标注可选）：{dx,dy,note?} 或 {distance,angle,note?}（像素；角度度，0=右、90=下、顺时针；note 是自由文本，说明这条偏移指代什么/什么在移动或被影响）；null 移除。add/update 时通常直接写进 annotation/patch，也可用此顶层字段。' },
          parentId: { type: 'string', description: '子区域标注用：父区域标注 id（必须是 rect/ellipse/polygon 区域形状；传空字符串或 null 表示移到顶层；add/update 时通常直接写进 annotation/patch，也可用此顶层字段）。' },
          time: { type: 'object', additionalProperties: true, description: '（已废弃，仅旧数据迁移读取）时间轴成员改由 board.timelines 显式引用（add_timeline_item）。' },
          timelineRegion: { type: 'boolean', description: '（已废弃，仅旧数据迁移读取）时间轴不再按区域几何归属；改用 add_timeline / add_timeline_item 显式选择标注。' },
          link: { type: 'object', additionalProperties: true, description: 'add_link 用：箭头连线对象 {from,to,label,description,bidirectional,dashed,color,physical,waypoints}；label 是自由配置的语义（连起来是什么意思）；physical=false 只在箭头图谱/列表显示，不在地图上画物理箭头；waypoints 为物理箭头折点 [{x,y}]。' },
          physical: { type: 'boolean', description: 'add_link / update_link：是否画物理箭头（默认 true；false 仅在知识图谱/列表中显示该引用关系）。' },
          waypoints: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'add_link / update_link：物理箭头折点数组 [{x,y}]；传 null 清除折点。' },
          timelineId: { type: 'string', description: 'add_timeline_item / update_timeline_item / remove_timeline_item：时间轴 id。' },
          itemId: { type: 'string', description: 'update_timeline_item / remove_timeline_item：时间轴条目 id（也可用 annotationId 指定）。' },
          annotationId: { type: 'string', description: 'add_timeline_item / update_timeline_item：被引用进时间轴的标注 id。' },
          start: { type: 'number', description: '时间轴条目开始时间（秒，≥0）。' },
          duration: { type: 'number', description: '时间轴条目时长（秒，>0，默认 3）。' },
          note: { type: 'string', description: '时间轴说明 / 引用说明。' },
          regionId: { type: 'string', description: '时间轴可选关联的区域标注 id（仅视觉关联，不决定成员）。' },
          external: { type: 'boolean', description: '时间轴条目是否作为外部引用：关联了区域 (regionId) 的时间轴默认只能引用区域内部/子区域内部的标注；引用非子级标注时必须设 external:true。' },
          target: { type: 'string', description: 'add_reference / update_reference：被引用的标注板项目 id。' },
          items: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'add_timeline / update_timeline：时间轴条目数组。' },
          from: { type: 'string', description: 'add_link / update_link 顶层便捷参数：起点标注 id。' },
          to: { type: 'string', description: 'add_link / update_link 顶层便捷参数：终点标注 id。' },
          label: { type: 'string', description: 'add_link / update_link 顶层便捷参数：箭头语义（自由文本，如 会追向 / 掉落于 / 由它解锁）。' },
          bidirectional: { type: 'boolean', description: 'add_link / update_link 顶层便捷参数：是否双向箭头。' },
          dashed: { type: 'boolean', description: 'add_link / update_link 顶层便捷参数：是否虚线。' },
          color: { type: 'string', description: 'add_link / update_link 顶层便捷参数：箭头颜色（#rrggbb）。' },
          path: { type: 'string', description: 'import_bundle 用：本地压缩包路径（.zip，绝对路径或相对当前工作目录）。' },
          overwrite: { type: 'boolean', description: 'import_bundle：project 已存在时是否覆盖（默认 false，会报错）。' },
          tileX: { type: 'number', description: 'convert_coords 用：格坐标 x（可为小数，格中心 = 整数+0.5）。' },
          tileY: { type: 'number', description: 'convert_coords 用：格坐标 y。' },
          x: { type: 'number', description: 'convert_coords 用：像素坐标 x。' },
          y: { type: 'number', description: 'convert_coords 用：像素坐标 y。' },
        },
      },
      output: {
        schema: OUTPUT_SCHEMA,
        render(_args, value) {
          return text(typeof value?.message === 'string' && value.message !== '' ? value.message : JSON.stringify(value))
        },
      },
      presentCall(args) {
        const action = typeof args?.action === 'string' ? args.action : 'get_board'
        const kind = ['list_projects', 'get_board', 'summary', 'timeline', 'list_annotations', 'get_annotation', 'list_links', 'list_extensions', 'validate', 'convert_coords'].includes(action) ? 'read' : 'execute'
        return { card: 'generic', title: `平面标注 · ${action}`, kind }
      },
      async execute(args, ctx) {
        const action = typeof args?.action === 'string' ? args.action : ''
        try {
          return await runAction(action, args ?? {}, store)
        } catch (error) {
          return { ok: false, action, message: `失败：${error instanceof Error ? error.message : String(error)}` }
        }
      },
    },
  ]
}

function fail(action, message, extra = {}) {
  return { ok: false, action, message, ...extra }
}

function needProject(action, args) {
  const project = typeof args.project === 'string' ? args.project.trim() : ''
  if (project === '') return null
  return project
}

function filterAnnotations(board, ext, args) {
  const category = typeof args.category === 'string' ? args.category.trim() : ''
  const layer = typeof args.layer === 'string' ? args.layer.trim() : ''
  const tag = typeof args.tag === 'string' ? args.tag.trim().toLowerCase() : ''
  const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
  const type = typeof args.type === 'string' ? args.type.trim() : ''
  return board.annotations.filter(a => {
    if (category !== '' && a.category !== category) return false
    if (layer !== '' && a.layer !== layer) return false
    if (type !== '' && a.type !== type) return false
    if (tag !== '' && !(a.tags ?? []).some(t => String(t).toLowerCase() === tag)) return false
    if (query !== '') {
      const hay = [a.title, a.description, a.category, ...(a.tags ?? []), JSON.stringify(a.props ?? {})].join(' ').toLowerCase()
      if (!hay.includes(query)) return false
    }
    return true
  })
}

function fmtNum(n) {
  const r = Math.round(Number(n) * 100) / 100
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

async function runAction(action, args, store) {
  if (action === 'list_projects') {
    store.ensureRoot()
    const projects = store.listProjects()
    if (projects.length === 0) {
      return { ok: true, action, message: `还没有标注板。rootDir=${store.rootDir}\n用 create_project 新建，例如：{project:"my-map", title:"我的地图", image:"path/to/map.png", extension:"generic"}` }
    }
    const lines = [`标注板（rootDir=${store.rootDir}，共 ${projects.length} 个）：`]
    for (const p of projects) {
      lines.push(`- ${p.id} · ${p.title} · ${p.canvas.width}×${p.canvas.height} · 标注 ${p.annotationCount} 条 · 扩展 ${p.extension}${p.hasBackground ? ' · 有背景图' : ''} · 更新 ${p.updatedAt}`)
    }
    return { ok: true, action, message: lines.join('\n') }
  }

  if (action === 'create_project') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'create_project 需要 project（项目 id，字母数字/中文/_ - .）')
    const r = store.createProject({
      project,
      title: typeof args.title === 'string' ? args.title : '',
      description: typeof args.description === 'string' ? args.description : '',
      width: typeof args.width === 'number' ? args.width : undefined,
      height: typeof args.height === 'number' ? args.height : undefined,
      extension: typeof args.extension === 'string' && args.extension !== '' ? args.extension : 'generic',
      image: typeof args.image === 'string' && args.image !== '' ? args.image : null,
    })
    if (!r.ok) return fail(action, r.error)
    const b = r.board
    const extInfo = store.extensionForBoard(project, b)
    return {
      ok: true,
      action,
      message: `已创建标注板 ${project}（${b.title}），画布 ${b.canvas.width}×${b.canvas.height}，扩展 ${b.extension}${extInfo.ok ? '' : `（警告：${extInfo.errors.join('；')}）`}${b.canvas.background.type === 'image' ? `，背景图 ${b.canvas.background.src}` : ''}。\n数据文件：${r.dir}\\board.json`,
      project,
      board: b,
    }
  }

  if (action === 'get_board' || action === 'summary') {
    const project = needProject(action, args)
    if (project === null) return fail(action, `${action} 需要 project`)
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}（用 list_projects 查看）`)
    const board = store.loadBoard(project)
    const extInfo = store.extensionForBoard(project, board)
    const filtered = filterAnnotations(board, extInfo.merged, args)
    if (typeof args.format === 'string' && args.format.toLowerCase() === 'json') {
      const view = { ...board, annotations: filtered }
      return { ok: true, action, message: JSON.stringify(view, null, 2), board: view }
    }
    if (filtered.length !== board.annotations.length) {
      const lines = [`（过滤后 ${filtered.length} / ${board.annotations.length} 条）`]
      for (const ann of filtered) lines.push(annotationText(ann, extInfo.merged, board))
      return { ok: true, action, message: lines.join('\n'), count: filtered.length }
    }
    return { ok: true, action, message: boardSummary(board, extInfo.merged), board }
  }

  if (action === 'timeline') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'timeline 需要 project')
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
    const board = store.loadBoard(project)
    const ext = store.extensionForBoard(project, board).merged
    const all = timelineView(board)
    if (all.length === 0) {
      return {
        ok: true,
        action,
        message: '还没有时间轴。用 add_timeline 创建一条时间轴（可独立于区域），再用 add_timeline_item 选择要引用的标注并填写说明/起止时间。',
        timelines: [],
      }
    }
    const onlyId = typeof args.id === 'string' ? args.id.trim() : ''
    const view = onlyId === '' ? all : all.filter(t => t.id === onlyId)
    if (view.length === 0) return fail(action, `找不到时间轴：${onlyId}（现有：${all.map(t => `${t.id} / ${t.title}`).join('；')}）`)
    const text = onlyId === '' ? timelineText(board, ext) : timelineText({ ...board, timelines: board.timelines.filter(t => t.id === onlyId) }, ext)
    return {
      ok: true,
      action,
      message: `共 ${view.length} 条时间轴：\n\n${text}`,
      timelines: view.map(t => ({ id: t.id, title: t.title, end: t.end, count: t.count, items: t.timed.map(a => ({ itemId: a.itemId, annotationId: a.id, start: a.start, duration: a.duration, note: a.timelineNote, external: a.external === true })) })),
    }
  }

  if (action === 'add_timeline') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'add_timeline 需要 project')
    const input = {}
    for (const k of ['title', 'description', 'color', 'regionId', 'items']) if (args[k] !== undefined) input[k] = args[k]
    const r = store.addTimeline(project, input, { author: 'ai' })
    if (!r.ok) return fail(action, `创建时间轴失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    return { ok: true, action, message: `已创建时间轴：${r.timeline.title} [${r.timeline.id}]（${r.timeline.items.length} 项引用）。` + (r.timeline.regionId ? '已关联区域：默认只能引用区域内部/子区域内部的标注；引用非子级标注请设 external:true（外部引用）。' : '用 add_timeline_item 把需要的标注加入这条时间轴并填写说明。'), timeline: r.timeline }
  }

  if (action === 'update_timeline') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'update_timeline 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'update_timeline 需要 id（时间轴 id）')
    const patch = { ...(typeof args.patch === 'object' && args.patch !== null ? args.patch : {}) }
    for (const k of ['title', 'description', 'color', 'regionId', 'items']) if (patch[k] === undefined && args[k] !== undefined) patch[k] = args[k]
    const r = store.updateTimeline(project, id, patch, { author: 'ai' })
    if (!r.ok) return fail(action, `修改时间轴失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    return { ok: true, action, message: `已更新时间轴：${r.timeline.title} [${r.timeline.id}]（${r.timeline.items.length} 项引用）。`, timeline: r.timeline }
  }

  if (action === 'delete_timeline') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'delete_timeline 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'delete_timeline 需要 id')
    const r = store.deleteTimeline(project, id)
    if (!r.ok) return fail(action, r.error)
    return { ok: true, action, message: `已删除时间轴 ${id}（被引用的标注保留）。` }
  }

  if (action === 'add_timeline_item') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'add_timeline_item 需要 project')
    const timelineId = typeof args.timelineId === 'string' ? args.timelineId.trim() : ''
    if (timelineId === '') return fail(action, 'add_timeline_item 需要 timelineId（时间轴 id）')
    const input = {}
    for (const k of ['annotationId', 'start', 'duration', 'note', 'external']) if (args[k] !== undefined) input[k] = args[k]
    const r = store.addTimelineItem(project, timelineId, input, { author: 'ai' })
    if (!r.ok) return fail(action, `添加时间轴条目失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    return { ok: true, action, message: `已把标注 ${r.item.annotationId} 引用进时间轴「${r.timeline.title}」[${r.timeline.id}]：[${r.item.start}s → ${r.item.start + r.item.duration}s]（${r.item.duration}s）${r.item.note ? ` · 说明：${r.item.note}` : ''}。`, item: r.item, timeline: r.timeline }
  }

  if (action === 'update_timeline_item') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'update_timeline_item 需要 project')
    const timelineId = typeof args.timelineId === 'string' ? args.timelineId.trim() : ''
    const itemId = (typeof args.itemId === 'string' && args.itemId.trim() !== '') ? args.itemId.trim() : (typeof args.annotationId === 'string' ? args.annotationId.trim() : '')
    if (timelineId === '' || itemId === '') return fail(action, 'update_timeline_item 需要 timelineId 与 itemId（或 annotationId）')
    const patch = { ...(typeof args.patch === 'object' && args.patch !== null ? args.patch : {}) }
    for (const k of ['annotationId', 'start', 'duration', 'note', 'external']) if (patch[k] === undefined && args[k] !== undefined) patch[k] = args[k]
    const r = store.updateTimelineItem(project, timelineId, itemId, patch)
    if (!r.ok) return fail(action, `修改时间轴条目失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    return { ok: true, action, message: `已更新时间轴条目 [${r.item.id}]：标注 ${r.item.annotationId} · [${r.item.start}s → ${r.item.start + r.item.duration}s]（${r.item.duration}s）${r.item.note ? ` · 说明：${r.item.note}` : ''}。`, item: r.item, timeline: r.timeline }
  }

  if (action === 'remove_timeline_item') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'remove_timeline_item 需要 project')
    const timelineId = typeof args.timelineId === 'string' ? args.timelineId.trim() : ''
    const itemId = (typeof args.itemId === 'string' && args.itemId.trim() !== '') ? args.itemId.trim() : (typeof args.annotationId === 'string' ? args.annotationId.trim() : '')
    if (timelineId === '' || itemId === '') return fail(action, 'remove_timeline_item 需要 timelineId 与 itemId（或 annotationId）')
    const r = store.removeTimelineItem(project, timelineId, itemId)
    if (!r.ok) return fail(action, r.error)
    return { ok: true, action, message: `已从时间轴移除条目 ${itemId}（标注保留）。` }
  }

  if (action === 'list_references') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'list_references 需要 project')
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
    const board = store.loadBoard(project)
    const refs = Array.isArray(board.references) ? board.references : []
    if (refs.length === 0) return { ok: true, action, message: '这个标注板还没有引用其它标注板。用 add_reference（target=标注板项目 id、note=说明）添加修改参考。', references: [] }
    const lines = [`共 ${refs.length} 个引用标注板：`]
    for (const r of refs) {
      let exists = false
      try { exists = store.hasProject(r.project) } catch { exists = false }
      lines.push(`- [${r.id}] ${r.project}${exists ? '' : '（⚠ 标注板不存在）'}` + (r.note ? ` — ${r.note}` : ''))
    }
    return { ok: true, action, message: lines.join('\n'), references: refs }
  }

  if (action === 'add_reference') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'add_reference 需要 project')
    const target = (typeof args.target === 'string' ? args.target.trim() : (typeof args.patch?.project === 'string' ? args.patch.project.trim() : (typeof args.project_ref === 'string' ? args.project_ref.trim() : '')))
    if (target === '') return fail(action, 'add_reference 需要 target（被引用的标注板项目 id）')
    const r = store.addReference(project, { project: target, note: typeof args.note === 'string' ? args.note : (typeof args.patch?.note === 'string' ? args.patch.note : '') }, { author: 'ai' })
    if (!r.ok) return fail(action, `添加引用失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    return { ok: true, action, message: `已添加引用：${r.reference.project} [${r.reference.id}]${r.reference.note ? ` — ${r.reference.note}` : ''}。修改本标注板时你先读被引用的标注板作为参考。`, reference: r.reference }
  }

  if (action === 'update_reference') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'update_reference 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'update_reference 需要 id（引用 id）')
    const patch = { ...(typeof args.patch === 'object' && args.patch !== null ? args.patch : {}) }
    if (patch.project === undefined && typeof args.target === 'string' && args.target.trim() !== '') patch.project = args.target.trim()
    if (patch.note === undefined && typeof args.note === 'string') patch.note = args.note
    const r = store.updateReference(project, id, patch, { author: 'ai' })
    if (!r.ok) return fail(action, `修改引用失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    return { ok: true, action, message: `已更新引用 [${r.reference.id}]：${r.reference.project}${r.reference.note ? ` — ${r.reference.note}` : ''}。`, reference: r.reference }
  }

  if (action === 'delete_reference') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'delete_reference 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'delete_reference 需要 id')
    const r = store.deleteReference(project, id)
    if (!r.ok) return fail(action, r.error)
    return { ok: true, action, message: `已删除引用 ${id}。` }
  }

  if (action === 'list_annotations') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'list_annotations 需要 project')
    const board = store.loadBoard(project)
    const extInfo = store.extensionForBoard(project, board)
    const list = filterAnnotations(board, extInfo.merged, args)
    if (list.length === 0) return { ok: true, action, message: `没有符合条件的标注（共 ${board.annotations.length} 条）。`, annotations: [] }
    const lines = [`共 ${list.length} 条标注：`]
    for (const ann of list) lines.push(annotationText(ann, extInfo.merged, board))
    return { ok: true, action, message: lines.join('\n'), annotations: list }
  }

  if (action === 'get_annotation') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'get_annotation 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'get_annotation 需要 id')
    const board = store.loadBoard(project)
    const ext = store.extensionForBoard(project, board).merged
    const ann = board.annotations.find(a => a.id === id)
    if (ann === undefined) return fail(action, `找不到标注：${id}`)
    return { ok: true, action, message: `${annotationText(ann, ext, board)}\n\n原始 JSON:\n${JSON.stringify(ann, null, 2)}`, annotation: ann }
  }

  if (action === 'add_annotation') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'add_annotation 需要 project')
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
    if (typeof args.annotation !== 'object' || args.annotation === null) return fail(action, 'add_annotation 需要 annotation 对象（见工具说明）')
    const annInput = { ...args.annotation }
    for (const k of ['offset', 'time', 'timelineRegion', 'parentId']) if (annInput[k] === undefined && args[k] !== undefined) annInput[k] = args[k]
    const r = store.addAnnotation(project, annInput, { author: 'ai' })
    if (!r.ok) return fail(action, `新增失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    const ext = store.extensionForBoard(project, r.board).merged
    return { ok: true, action, message: `已新增标注：\n${annotationText(r.annotation, ext, r.board)}`, annotation: r.annotation }
  }

  if (action === 'add_annotations') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'add_annotations 需要 project')
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
    if (!Array.isArray(args.annotations)) return fail(action, 'add_annotations 需要 annotations 数组')
    const r = store.addAnnotations(project, args.annotations, { author: 'ai' })
    const lines = [`成功新增 ${r.added.length} 条` + (r.errors.length > 0 ? `，失败 ${r.errors.length} 条：` : '：')]
    if (r.errors.length > 0) for (const e of r.errors) lines.push(`- ${e}`)
    for (const ann of r.added) lines.push(`+ ${ann.id} [${ann.category}] ${ann.title} — ${describeShape(ann.shape, store.extensionForBoard(project, r.board).merged.grid)}`)
    return { ok: r.ok, action, message: lines.join('\n'), added: r.added.map(a => a.id), errors: r.errors }
  }

  if (action === 'update_annotation') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'update_annotation 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'update_annotation 需要 id')
    if (typeof args.patch !== 'object' || args.patch === null) return fail(action, 'update_annotation 需要 patch 对象')
    const patch = { ...args.patch }
    for (const k of ['offset', 'time', 'timelineRegion', 'parentId']) if (patch[k] === undefined && args[k] !== undefined) patch[k] = args[k]
    const r = store.updateAnnotation(project, id, patch, { author: 'ai' })
    if (!r.ok) return fail(action, `修改失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    const ext = store.extensionForBoard(project, r.board).merged
    return { ok: true, action, message: `已更新标注：\n${annotationText(r.annotation, ext, r.board)}`, annotation: r.annotation }
  }

  if (action === 'delete_annotation') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'delete_annotation 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'delete_annotation 需要 id')
    const r = store.deleteAnnotation(project, id)
    if (!r.ok) return fail(action, r.error)
    return { ok: true, action, message: `已删除标注 ${id}${r.removedChildren > 0 ? `（同时级联删除 ${r.removedChildren} 条子标注及它们相关的箭头）` : ''}。`, removed: r.removed, removedChildren: r.removedChildren }
  }

  if (action === 'clear_annotations') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'clear_annotations 需要 project')
    const category = typeof args.category === 'string' ? args.category.trim() : ''
    const layer = typeof args.layer === 'string' ? args.layer.trim() : ''
    if (category === '' && layer === '' && args.confirm !== true) {
      return fail(action, '这会清空全部标注；不带 category/layer 过滤时必须传 confirm=true。')
    }
    const r = store.clearAnnotations(project, { category, layer })
    return { ok: true, action, message: `已清除 ${r.removed} 条标注（剩余 ${r.remaining} 条）。` }
  }

  if (action === 'list_links') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'list_links 需要 project')
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
    const board = store.loadBoard(project)
    const fromF = typeof args.from === 'string' ? args.from.trim() : ''
    const toF = typeof args.to === 'string' ? args.to.trim() : ''
    const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
    let links = Array.isArray(board.links) ? board.links : []
    if (fromF !== '') links = links.filter(l => l.from === fromF)
    if (toF !== '') links = links.filter(l => l.to === toF)
    if (query !== '') {
      links = links.filter(l => [l.label, l.description, l.from, l.to, l.id, ...(board.annotations.filter(a => a.id === l.from || a.id === l.to).map(a => a.title ?? ''))].join(' ').toLowerCase().includes(query))
    }
    if (links.length === 0) return { ok: true, action, message: `没有符合条件的箭头连线（共 ${(board.links ?? []).length} 条）。`, links: [] }
    const lines = [`共 ${links.length} 条箭头连线：`]
    for (const l of links) lines.push(`[${l.id}] ${linkText(l, board)}`)
    return { ok: true, action, message: lines.join('\n'), links }
  }

  if (action === 'add_link') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'add_link 需要 project')
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
    const input = { ...(typeof args.link === 'object' && args.link !== null ? args.link : {}) }
    for (const k of ['from', 'to', 'label', 'description', 'bidirectional', 'dashed', 'color', 'physical', 'waypoints']) {
      if (input[k] === undefined && args[k] !== undefined) input[k] = args[k]
    }
    const r = store.addLink(project, input, { author: 'ai' })
    if (!r.ok) return fail(action, `新增箭头失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    const board = store.loadBoard(project)
    return { ok: true, action, message: `已新增箭头连线：\n[${r.link.id}] ${linkText(r.link, board)}`, link: r.link }
  }

  if (action === 'update_link') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'update_link 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'update_link 需要 id')
    const patch = { ...(typeof args.patch === 'object' && args.patch !== null ? args.patch : {}) }
    for (const k of ['from', 'to', 'label', 'description', 'bidirectional', 'dashed', 'color', 'physical', 'waypoints']) {
      if (patch[k] === undefined && args[k] !== undefined) patch[k] = args[k]
    }
    const r = store.updateLink(project, id, patch, { author: 'ai' })
    if (!r.ok) return fail(action, `修改箭头失败：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    const board = store.loadBoard(project)
    return { ok: true, action, message: `已更新箭头连线：\n[${r.link.id}] ${linkText(r.link, board)}`, link: r.link }
  }

  if (action === 'delete_link') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'delete_link 需要 project')
    const id = typeof args.id === 'string' ? args.id.trim() : ''
    if (id === '') return fail(action, 'delete_link 需要 id')
    const r = store.deleteLink(project, id)
    if (!r.ok) return fail(action, r.error)
    return { ok: true, action, message: `已删除箭头连线 ${id}。` }
  }

  if (action === 'set_background') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'set_background 需要 project')
    if (typeof args.image !== 'string' || args.image.trim() === '') return fail(action, 'set_background 需要 image（本地图片路径）')
    const fit = typeof args.width === 'number' && typeof args.height === 'number' ? false : true
    const r = store.setBackgroundFromPath(project, args.image, { fitCanvas: fit })
    if (!r.ok) return fail(action, r.error)
    let board = r.board
    if (!fit) {
      board = store.saveBoard(project, { ...board, canvas: { ...board.canvas, width: args.width, height: args.height } })
    }
    return { ok: true, action, message: `背景图已设置：${r.image.src}（${r.image.width ?? '?'}×${r.image.height ?? '?'} px），画布 ${board.canvas.width}×${board.canvas.height}。`, board }
  }

  if (action === 'update_board') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'update_board 需要 project')
    const board = store.loadBoard(project)
    const patch = typeof args.patch === 'object' && args.patch !== null ? args.patch : args
    const next = JSON.parse(JSON.stringify(board))
    if (typeof patch.title === 'string') next.title = patch.title
    if (typeof patch.description === 'string') next.description = patch.description
    if (typeof patch.extension === 'string' && patch.extension.trim() !== '') next.extension = patch.extension.trim()
    if (patch.grid !== undefined) next.grid = patch.grid
    if (typeof patch.width === 'number' && patch.width > 0) next.canvas.width = patch.width
    if (typeof patch.height === 'number' && patch.height > 0) next.canvas.height = patch.height
    if (typeof patch.opacity === 'number') next.canvas.background.opacity = Math.min(1, Math.max(0, patch.opacity))
    if (patch.backgroundVisible !== undefined) next.canvas.background.visible = patch.backgroundVisible !== false
    if (Array.isArray(patch.layers)) next.layers = patch.layers
    if (typeof patch.extension === 'string' && patch.extension.trim() !== '' && next.extension !== board.extension) {
      const snap = store.ensureTemplateSnapshot(project, next.extension)
      if (!snap.ok) return fail(action, `扩展模板不可用：\n${(snap.errors ?? ['未知模板']).map(e => `- ${e}`).join('\n')}`, { errors: snap.errors })
    }
    const saved = store.saveBoard(project, next)
    return { ok: true, action, message: `标注板已更新：${saved.title} · ${saved.canvas.width}×${saved.canvas.height} · 模板 ${saved.extension}`, board: saved }
  }

  if (action === 'list_extensions') {
    const project = typeof args.project === 'string' && args.project.trim() !== '' ? args.project.trim() : null
    const available = store.listExtensions(project)
    const lines = [`可用模板（${available.length} 个）：`]
    for (const e of available) lines.push(`- ${e.id} · ${e.name}（${e.base ? '基础模板（固定）' : '扩展模板'}）· ${e.categoryCount} 类${e.extends?.length ? ` · 继承 ${e.extends.join(',')}` : ''}${e.description ? ` — ${e.description}` : ''}`)
    if (project !== null && store.hasProject(project)) {
      const board = store.loadBoard(project)
      const extInfo = store.extensionForBoard(project, board)
      lines.push('')
      lines.push(`当前项目 ${project} 使用扩展 ${board.extension}，合并后：`)
      lines.push('')
      lines.push(extensionText(extInfo.merged, { full: args.detail === true }))
    } else if (typeof args.extension === 'string' && args.extension !== '') {
      const map = store.extensionMap(null)
      if (!map.has(args.extension)) return fail(action, `找不到扩展模板：${args.extension}`)
      const rr = resolveExtension(map, args.extension)
      lines.push('')
      lines.push(extensionText(rr.merged, { full: args.detail === true }))
    }
    return { ok: true, action, message: lines.join('\n'), extensions: available }
  }

  if (action === 'add_extension') {
    if (typeof args.extensionDef !== 'object' || args.extensionDef === null) return fail(action, 'add_extension 需要 extensionDef（扩展 JSON 对象）')
    const project = typeof args.project === 'string' && args.project.trim() !== '' ? args.project.trim() : null
    if (project !== null) {
      if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
      const r = store.addExtension(args.extensionDef, { project })
      if (!r.ok) return fail(action, `扩展模板定义有误：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
      return { ok: true, action, message: `已注册项目级扩展模板 ${r.id}（仅 ${project} 可用）：${r.file}\n在 update_board 里把 extension 设为 "${r.id}" 即可使用。` }
    }
    const r = store.addExtension(args.extensionDef, { project: null })
    if (!r.ok) return fail(action, `扩展模板定义有误：\n${r.errors.map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    return { ok: true, action, message: `已注册扩展模板 ${r.id}：${r.file}\n用 create_project（或 update_board）选择 extension="${r.id}" 即可用该模板创建/切换实例；实例会快照模板定义，之后改模板不影响已有实例。` }
  }

  if (action === 'validate') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'validate 需要 project')
    const board = store.loadBoard(project)
    const extInfo = store.extensionForBoard(project, board)
    const errors = []
    const warnings = []
    if (!extInfo.ok) for (const e of extInfo.errors) errors.push(`扩展：${e}`)
    const seen = new Set()
    for (const ann of board.annotations) {
      if (seen.has(ann.id)) errors.push(`标注 id 重复：${ann.id}`)
      seen.add(ann.id)
      if (ann.type !== ann.shape?.kind) errors.push(`[${ann.id}] type=${ann.type} 与 shape.kind=${ann.shape?.kind} 不一致`)
      const cat = extInfo.merged.categoriesById[ann.category]
      if (cat === undefined) {
        errors.push(`[${ann.id}] 类别 "${ann.category}" 不在当前扩展 ${extInfo.merged.id} 里`)
      } else {
        for (const f of cat.fields) {
          const v = ann.props?.[f.key]
          if (f.required && (v === undefined || v === '' || v === null)) errors.push(`[${ann.id}] 缺少必填属性 ${f.key}（${f.label}）`)
          if (f.type === 'select' && v !== undefined && v !== '' && !(f.options ?? []).some(o => o.value === String(v))) {
            errors.push(`[${ann.id}] 属性 ${f.key} 的值 "${v}" 不在可选项内`)
          }
        }
      }
      if (!board.layers.some(l => l.id === ann.layer)) errors.push(`[${ann.id}] 图层 "${ann.layer}" 不存在`)
      const shapeCheck = normalizeShape(ann.shape)
      if (!shapeCheck.ok) errors.push(`[${ann.id}] 形状无效：${shapeCheck.error}`)
      if (typeof ann.color === 'string' && !/^#[0-9a-fA-F]{6}$/.test(ann.color)) errors.push(`[${ann.id}] 颜色不是 #rrggbb：${ann.color}`)
      if (cat !== undefined) {
        for (const f of cat.fields) {
          if (f.type !== 'number') continue
          const v = ann.props?.[f.key]
          if (v === undefined || v === '' || v === null) continue
          const n = Number(v)
          if (!Number.isFinite(n)) { errors.push(`[${ann.id}] 属性 ${f.key}（${f.label}）不是数字`); continue }
          if (f.min !== undefined && n < f.min) errors.push(`[${ann.id}] 属性 ${f.key}（${f.label}）小于最小值 ${f.min}`)
          if (f.max !== undefined && n > f.max) errors.push(`[${ann.id}] 属性 ${f.key}（${f.label}）大于最大值 ${f.max}`)
        }
      }
      // offset direction indicator
      if (ann.offset !== undefined && ann.offset !== null) {
        const o = normalizeOffset(ann.offset)
        if (!o.ok) errors.push(`[${ann.id}] 偏移方向指示无效：${o.error}`)
        else if (o.offset === null) warnings.push(`[${ann.id}] offset 为零向量，等于没有偏移指示`)
        else {
          const note = typeof ann.offset?.note === 'string' ? ann.offset.note.trim() : ''
          if (note === '') warnings.push(`[${ann.id}] 偏移指示缺少 note（建议补一句说明：这条偏移指代什么/什么在移动；自由文本，不限场景）`)
        }
      }
      // sub-region parent (子区域标注)
      if (ann.parentId !== undefined && ann.parentId !== null && ann.parentId !== '') {
        const parent = board.annotations.find(a => a.id === ann.parentId)
        if (!parent) errors.push(`[${ann.id}] parentId 指向的父区域不存在：${ann.parentId}`)
        else if (parent.id === ann.id) errors.push(`[${ann.id}] parentId 不能指向自身`)
        else if (!isAreaShape(parent.shape)) errors.push(`[${ann.id}] parentId 只能指向矩形/椭圆/多边形区域形状的标注（${ann.parentId} 是 ${parent.shape?.kind}）`)
        else {
          let cur = parent
          const seen = new Set([ann.id])
          let cycle = false
          while (cur) {
            if (seen.has(cur.id)) { cycle = true; break }
            seen.add(cur.id)
            cur = cur.parentId ? board.annotations.find(a => a.id === cur.parentId) : null
          }
          if (cycle) errors.push(`[${ann.id}] parentId 形成了循环引用`)
          else {
            const anchor = shapeAnchor(ann.shape)
            if (!pointInShape(parent.shape, anchor.x, anchor.y)) {
              warnings.push(`[${ann.id}] 子标注锚点不在父区域「${parent.title || parent.id}」范围内（坐标仍是地图全局像素）`)
            }
          }
        }
      }
    }
    // timelines: explicit annotation references + time spans + notes
    const seenTimelineIds = new Set()
    for (const t of (Array.isArray(board.timelines) ? board.timelines : [])) {
      if (typeof t.id !== 'string' || t.id.trim() === '') errors.push('时间轴缺少 id')
      else if (seenTimelineIds.has(t.id)) errors.push(`时间轴 id 重复：${t.id}`)
      seenTimelineIds.add(t.id)
      const seenItemIds = new Set()
      const seenItemAnn = new Set()
      for (const it of (Array.isArray(t.items) ? t.items : [])) {
        if (typeof it.id !== 'string' || it.id.trim() === '') errors.push(`[时间轴 ${t.id}] 条目缺少 id`)
        else if (seenItemIds.has(it.id)) errors.push(`[时间轴 ${t.id}] 条目 id 重复：${it.id}`)
        seenItemIds.add(it.id)
        if (!board.annotations.some(a => a.id === it.annotationId)) errors.push(`[时间轴 ${t.id}] 引用的标注不存在：${it.annotationId}`)
        if (seenItemAnn.has(it.annotationId)) errors.push(`[时间轴 ${t.id}] 标注 ${it.annotationId} 在同一条时间轴中重复引用`)
        seenItemAnn.add(it.annotationId)
        if (!Number.isFinite(Number(it.start)) || Number(it.start) < 0) errors.push(`[时间轴 ${t.id}] 条目 ${it.id || it.annotationId} 的 start 必须 ≥ 0`)
        if (!Number.isFinite(Number(it.duration)) || Number(it.duration) <= 0) errors.push(`[时间轴 ${t.id}] 条目 ${it.id || it.annotationId} 的 duration 必须 > 0`)
        if (typeof it.note !== 'string') errors.push(`[时间轴 ${t.id}] 条目 ${it.id || it.annotationId} 的 note 必须是字符串`)
      }
      const scope = timelineScopeCheck(board, t)
      for (const e of scope.errors) { const msg = `[时间轴 ${t.id}] ${e}`; if (!errors.includes(msg)) errors.push(msg) }
      for (const w of scope.warnings) { const msg = `[时间轴 ${t.id}] ${w}`; if (!warnings.includes(msg)) warnings.push(msg) }
      if ((t.items ?? []).length === 0) warnings.push(`时间轴「${t.title}」[${t.id}] 还没有引用标注`)
    }
    // board references
    const seenRefIds = new Set()
    const seenRefProjects = new Set()
    for (const r of (Array.isArray(board.references) ? board.references : [])) {
      if (typeof r.id !== 'string' || r.id.trim() === '') errors.push('引用缺少 id')
      else if (seenRefIds.has(r.id)) errors.push(`引用 id 重复：${r.id}`)
      seenRefIds.add(r.id)
      if (typeof r.project !== 'string' || r.project.trim() === '') errors.push(`[引用 ${r.id || '?'}] 缺少被引用的标注板 project`)
      else {
        if (r.project === project) errors.push(`[引用 ${r.id || '?'}] 不能引用标注板自身`)
        if (seenRefProjects.has(r.project)) errors.push(`[引用 ${r.id || '?'}] 重复引用同一标注板：${r.project}`)
        seenRefProjects.add(r.project)
        let exists = false
        try { exists = store.hasProject(r.project) } catch { exists = false }
        if (!exists && r.project !== project) warnings.push(`[引用 ${r.id || '?'}] 被引用的标注板不存在：${r.project}`)
      }
      const nr = normalizeReference(r, { existing: r })
      if (!nr.ok) errors.push(`[引用 ${r.id || '?'}] ${nr.errors.join('；')}`)
    }
    // arrow links
    const seenLinks = new Set()
    for (const l of (Array.isArray(board.links) ? board.links : [])) {
      if (seenLinks.has(l.id)) errors.push(`箭头 id 重复：${l.id}`)
      seenLinks.add(l.id)
      const nl = normalizeLink(l, { board, existing: l })
      if (!nl.ok) errors.push(`[箭头 ${l.id}] ${nl.errors.join('；')}`)
      if (typeof l.color === 'string' && !/^#[0-9a-fA-F]{6}$/.test(l.color)) errors.push(`[箭头 ${l.id}] 颜色不是 #rrggbb：${l.color}`)
      if ((l.label ?? '') === '' && (l.description ?? '') === '') warnings.push(`[箭头 ${l.id}] 语义 label 与说明都为空（连起来是什么意思还没配置）`)
      if (l.physical === false && Array.isArray(l.waypoints) && l.waypoints.length > 0) warnings.push(`[箭头 ${l.id}] physical=false 时折点不会显示（仅图谱关系）`)
    }
    const linkCount = Array.isArray(board.links) ? board.links.length : 0
    const head = `校验：${board.annotations.length} 条标注、${linkCount} 条箭头，扩展 ${extInfo.merged.id}，${errors.length} 个错误，${warnings.length} 条提醒。`
    if (errors.length === 0 && warnings.length === 0) {
      return { ok: true, action, message: `校验通过：${board.annotations.length} 条标注、${linkCount} 条箭头，扩展 ${extInfo.merged.id}，0 个问题。`, errors: [], warnings: [] }
    }
    const lines = [head]
    if (errors.length > 0) lines.push('错误：', ...errors.map(i => `- ${i}`))
    if (warnings.length > 0) lines.push('提醒（不影响保存/通过）：', ...warnings.map(i => `- ${i}`))
    return { ok: errors.length === 0, action, message: lines.join('\n'), errors, warnings }
  }

  if (action === 'export') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'export 需要 project')
    const format = typeof args.format === 'string' && args.format !== '' ? args.format : 'markdown'
    const r = store.exportBoard(project, format)
    if (!r.ok) return fail(action, r.error)
    return { ok: true, action, message: `已导出 ${r.format}：${r.file}（${r.bytes} 字节）`, file: r.file, relPath: r.relPath }
  }

  if (action === 'export_bundle') {
    const project = needProject(action, args)
    if (project === null) return fail(action, 'export_bundle 需要 project')
    if (!store.hasProject(project)) return fail(action, `项目不存在：${project}`)
    const r = exportBundleFile(store, project)
    if (!r.ok) return fail(action, r.error ?? (r.errors ?? []).join('；'))
    const lines = [
      `已导出压缩包：${r.file}（${r.bytes} 字节，${r.files.length} 个文件）`,
      '压缩包内含 board.json、images/、extensions/、extensions.resolved.json、exports/*.md|svg、summary.txt、AGENT_GUIDE.md（给未安装插件的 AI 的双语阅读指南）、README.md、manifest.json。',
      `压缩包内清单：${r.files.map(f => f.path).join('、')}`,
    ]
    if (r.warnings.length > 0) lines.push('提醒：', ...r.warnings.map(w => `- ${w}`))
    return { ok: true, action, message: lines.join('\n'), file: r.file, relPath: r.relPath, bytes: r.bytes, filename: r.filename, files: r.files.map(f => f.path), manifest: r.manifest, warnings: r.warnings }
  }

  if (action === 'import_bundle') {
    const rawPath = typeof args.path === 'string' ? args.path.trim() : ''
    if (rawPath === '') return fail(action, 'import_bundle 需要 path（zip 文件路径）')
    let filePath = path.isAbsolute(rawPath) ? rawPath : path.resolve(process.cwd(), rawPath)
    if (!fs.existsSync(filePath) && !path.isAbsolute(rawPath)) {
      const alt = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', rawPath)
      if (fs.existsSync(alt)) filePath = alt
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return fail(action, `压缩包不存在：${rawPath}`)
    const size = fs.statSync(filePath).size
    const maxBytes = 256 * 1024 * 1024
    if (size > maxBytes) return fail(action, `压缩包过大（${size} 字节，上限 ${maxBytes} 字节）`)
    let buf
    try { buf = fs.readFileSync(filePath) } catch (error) { return fail(action, `读取压缩包失败：${error instanceof Error ? error.message : String(error)}`) }
    const r = importBundleBuffer(store, buf, {
      project: typeof args.project === 'string' && args.project.trim() !== '' ? args.project.trim() : null,
      overwrite: args.overwrite === true,
    })
    if (!r.ok) return fail(action, `导入失败：\n${(r.errors ?? ['未知错误']).map(e => `- ${e}`).join('\n')}`, { errors: r.errors })
    const lines = [
      `已导入压缩包为新项目：${r.project}`,
      `统计：${r.stats.annotations} 条标注、${r.stats.links} 条箭头、${r.stats.timelines} 条时间轴（${r.stats.timelineItems} 个条目）、${r.stats.references} 个引用标注板（扩展 ${r.board.extension}）。`,
      '下一步阅读：get_board / summary / list_annotations / list_links / timeline / validate；也可在侧边栏「平面标注」里打开该项目。',
    ]
    if (r.warnings.length > 0) lines.push('导入提醒：', ...r.warnings.map(w => `- ${w}`))
    if (r.manifest?.readingOrder) lines.push(`压缩包阅读顺序：${r.manifest.readingOrder.join(' → ')}`)
    return {
      ok: true,
      action,
      message: lines.join('\n'),
      project: r.project,
      stats: r.stats,
      warnings: r.warnings,
      manifest: r.manifest,
    }
  }

  if (action === 'convert_coords') {
    const project = typeof args.project === 'string' && args.project.trim() !== '' ? args.project.trim() : null
    let grid = { cellWidth: 16, cellHeight: 16, originX: 0, originY: 0, label: '格' }
    if (project !== null && store.hasProject(project)) {
      const board = store.loadBoard(project)
      grid = store.extensionForBoard(project, board).merged.grid
    }
    if (typeof args.tileX === 'number' || typeof args.tileY === 'number') {
      const tx = typeof args.tileX === 'number' ? args.tileX : 0
      const ty = typeof args.tileY === 'number' ? args.tileY : 0
      const p = fromGrid(tx, ty, grid)
      const pc = fromGrid(tx + 0.5, ty + 0.5, grid)
      return { ok: true, action, message: `格 (${tx}, ${ty}) → 像素角点 (${p.x}, ${p.y})；该格中心 (${pc.x}, ${pc.y})（格 ${grid.cellWidth}×${grid.cellHeight} px，原点 ${grid.originX},${grid.originY}）。` }
    }
    if (typeof args.x === 'number' || typeof args.y === 'number') {
      const g = toGrid(typeof args.x === 'number' ? args.x : 0, typeof args.y === 'number' ? args.y : 0, grid)
      return { ok: true, action, message: `像素 (${args.x ?? 0}, ${args.y ?? 0}) → 格 (${g.x}, ${g.y})，所在格 (${g.cellX}, ${g.cellY})（格 ${grid.cellWidth}×${grid.cellHeight} px）。` }
    }
    return fail(action, 'convert_coords 需要 x,y 或 tileX,tileY')
  }

  return fail(action, `未知操作：${action}（可用：${ACTIONS.join(' / ')}）`)
}

export { normalizeExtension }
