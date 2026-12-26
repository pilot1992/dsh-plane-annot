import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const pluginDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const imp = (rel) => pathToFileURL(path.join(pluginDir, rel)).href
const { PlaneAnnotStore, readImageSize } = await import(imp('lib/store.js'))
const { createTools } = await import(imp('lib/tools.js'))
const { createRoutes } = await import(imp('lib/routes.js'))
const schema = await import(imp('lib/schema.js'))
const zipLib = await import(imp('lib/zip.js'))
const bundleLib = await import(imp('lib/bundle.js'))

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'plane-annot-test-'))
const store = new PlaneAnnotStore({ rootDir: tmpRoot, logger: { warn: (m) => console.log('WARN', m), info: () => {} } })
let pass = 0
let fail = 0
function check(name, cond, extra = '') {
  if (cond) { pass += 1; console.log(`PASS ${name}${extra ? ' — ' + extra : ''}`) } else { fail += 1; console.log(`FAIL ${name}${extra ? ' — ' + extra : ''}`) }
}

// 1) extensions (built-in default preset: generic only)
const exts = store.listExtensions(null)
check('builtin extensions listed', exts.length === 1 && exts[0].id === 'generic', exts.map(e => e.id).join(','))
const gen = store.resolveExtensionFor(null, 'generic')
check('generic extension resolves', gen.ok && gen.merged.chain.join('>') === 'generic' && gen.merged.categoriesById.region && gen.merged.categoriesById.point && gen.merged.categoriesById.timeline_zone, gen.errors.join(';'))
check('generic route direction options', gen.merged.categoriesById.route.fields.some(f => f.key === 'direction' && f.options.some(o => o.value === 'forward') && f.options.some(o => o.value === 'both')))
check('generic timeline_zone role + fields', gen.merged.categoriesById.timeline_zone.role === 'timeline_region' && gen.merged.categoriesById.timeline_zone.fields.some(f => f.key === 'scene'))
check('generic extra categories', ['area', 'oval', 'line', 'note'].every(id => gen.merged.categoriesById[id] !== undefined))
check('generic grid 16px', gen.merged.grid.cellWidth === 16 && gen.merged.grid.cellHeight === 16 && gen.merged.grid.label === '格')
check('base template is marked fixed', exts[0].base === true && exts[0].source === 'base' && gen.merged.categories.length === 8)
// templates extend the fixed base template automatically, and can only append fields to base categories
const bareAdd = store.addExtension({ id: 'bare-template', name: '裸模板', extends: null, categories: [
  { id: 'monster', name: '怪物', defaultShape: 'point', fields: [{ key: 'hp', label: '血量', type: 'number', default: 10, min: 1, max: 999 }] },
  { id: 'point', name: '被改名', glyph: 'X', fields: [{ key: 'danger', label: '危险', type: 'boolean', default: false }] },
] })
const bareRes = store.resolveExtensionFor(null, 'bare-template')
check('template without extends still includes fixed base 8 categories', bareAdd.ok && bareRes.ok && bareRes.merged.chain.join('>') === 'generic>bare-template' && ['region', 'area', 'oval', 'route', 'line', 'point', 'note', 'timeline_zone', 'monster'].every(id => bareRes.merged.categoriesById[id] !== undefined), bareRes.errors.join(';'))
const barePoint = bareRes.merged.categoriesById.point
check('base category metadata + fields cannot be replaced, only extended', barePoint.name === '点位' && barePoint.glyph === '●' && barePoint.fields.some(f => f.key === 'note') && barePoint.fields.some(f => f.key === 'danger'), JSON.stringify({ name: barePoint.name, fields: barePoint.fields.map(f => f.key) }))
const genericOverwrite = store.addExtension({ id: 'generic', name: '篡改基础模板', categories: [] })
check('generic base template cannot be overwritten or deleted', genericOverwrite.ok === false && genericOverwrite.errors.join(';').includes('基础模板'), JSON.stringify(genericOverwrite.errors))
fs.mkdirSync(path.join(tmpRoot, 'extensions'), { recursive: true })
fs.writeFileSync(path.join(tmpRoot, 'extensions', 'generic.json'), JSON.stringify({ id: 'generic', name: '手写覆盖', categories: [] }))
const genAfter = store.resolveExtensionFor(null, 'generic')
check('hand-written generic template file is ignored (base stays fixed)', genAfter.ok && genAfter.merged.name === '通用平面标注' && genAfter.merged.categories.length === 8 && genAfter.merged.categoriesById.timeline_zone !== undefined)
fs.rmSync(path.join(tmpRoot, 'extensions', 'generic.json'), { force: true })

// 2) create project + background image
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAHgAAABQCAYAAAB1Q1QGAAAAC0lEQVR4nO3BAQEAAACCIP+vbkhAAQAAAABJRU5ErkJggg==',
  'base64',
)
const imgPath = path.join(tmpRoot, 'sample.png')
fs.writeFileSync(imgPath, png)
const sz = readImageSize(png)
check('readImageSize png', sz !== null && sz.width === 120 && sz.height === 80, JSON.stringify(sz))
const created = store.createProject({ project: 'test-board', title: '测试标注板', description: 'demo', extension: 'generic', image: imgPath })
check('createProject with image', created.ok && created.board.canvas.width === 120 && created.board.canvas.height === 80 && created.board.canvas.background.src.startsWith('images/'), JSON.stringify(created.errors ?? created.error ?? created.board?.canvas))
check('project files exist', fs.existsSync(path.join(tmpRoot, 'test-board', 'board.json')) && fs.existsSync(path.join(tmpRoot, 'test-board', 'images', 'sample.png')))
check('duplicate project rejected', store.createProject({ project: 'test-board' }).ok === false)
check('bad project id rejected', store.createProject({ project: '../evil' }).ok === false)

// 3) annotations (generic default categories)
const a1 = store.addAnnotation('test-board', { category: 'point', title: '测试点', description: '标注说明', shape: { kind: 'point', x: 40, y: 30 }, props: { note: '备注说明' }, tags: ['item', 'pickup'], color: '#4dd0e1' })
check('add point annotation', a1.ok && a1.annotation.id && a1.annotation.type === 'point' && a1.annotation.props.note === '备注说明', JSON.stringify(a1.errors ?? ''))
const a2 = store.addAnnotation('test-board', { category: 'region', shape: { kind: 'rect', x: 10, y: 10, w: 50, h: 30 }, title: '可通行区域', description: '可自由穿行', props: { role: '通行区域' } })
check('add rect region', a2.ok && a2.annotation.type === 'rect', JSON.stringify(a2.errors ?? ''))
const a3 = store.addAnnotation('test-board', { category: 'area', shape: { kind: 'polygon', points: [[60, 20], [90, 20], [85, 55], [62, 48]] }, title: '多边形区域', description: '示例多边形', props: { role: '示例用途' } })
check('add polygon area', a3.ok && a3.annotation.type === 'polygon', JSON.stringify(a3.errors ?? ''))
const a4 = store.addAnnotation('test-board', { category: 'route', points: [[5, 70], [30, 65], [55, 72]], title: '巡逻路线', description: '沿小径来回', props: { direction: 'forward' }, layer: 'routes' })
check('add polyline route shorthand', a4.ok && a4.annotation.shape.kind === 'polyline' && a4.annotation.shape.points.length === 3, JSON.stringify(a4.errors ?? ''))
const aLine = store.addAnnotation('test-board', { category: 'line', shape: { kind: 'line', x1: 0, y1: 0, x2: 20, y2: 20, arrow: true }, title: '指向', props: { note: '连线说明' } })
check('add line arrow', aLine.ok && aLine.annotation.shape.arrow === true, JSON.stringify(aLine.errors ?? ''))
const aEll = store.addAnnotation('test-board', { category: 'oval', shape: { kind: 'ellipse', cx: 30, cy: 30, rx: 8, ry: 5 }, title: '椭圆区域', props: { note: '椭圆说明' } })
check('add ellipse oval', aEll.ok && aEll.annotation.type === 'ellipse', JSON.stringify(aEll.errors ?? ''))
const bad = store.addAnnotation('test-board', { category: 'route', shape: { kind: 'point', x: 1, y: 2 }, props: { direction: 'nope-not-real' } })
check('invalid select option rejected', bad.ok === false && bad.errors.join(';').includes('不在可选项'), JSON.stringify(bad.errors))
const bad2 = store.addAnnotation('test-board', { category: 'nope-cat', shape: { kind: 'point', x: 1, y: 2 } })
check('unknown category rejected', bad2.ok === false && bad2.errors.join(';').includes('未知类别'))
const batch = store.addAnnotations('test-board', [
  { category: 'point', shape: { kind: 'point', x: 80, y: 60 }, props: { note: '批量点位' }, title: '点位一' },
  { category: 'route', shape: { kind: 'point', x: 999, y: 999 }, props: { direction: 'bad-direction' }, title: '坏的' },
  { category: 'note', shape: { kind: 'point', x: 100, y: 70 }, props: { note: '内容' }, title: '文字笔记', description: '测试触发' },
])
check('batch add partial success', batch.added.length === 2 && batch.errors.length === 1 && batch.ok === false, JSON.stringify(batch.errors))
const upd = store.updateAnnotation('test-board', a1.annotation.id, { description: '更新后的说明', props: { note: '更新后的属性' }, tags: ['updated'] })
check('update annotation merges props', upd.ok && upd.annotation.description === '更新后的说明' && upd.annotation.props.note === '更新后的属性' && upd.annotation.tags[0] === 'updated', JSON.stringify(upd.errors ?? ''))
const board = store.loadBoard('test-board')
check('board has 8 annotations', board.annotations.length === 8, 'n=' + board.annotations.length)

// 4) validate
const tools = createTools({ store })
const planeTool = tools[0]
async function run(args) { return planeTool.execute(args, {}) }
const v = await run({ action: 'validate', project: 'test-board' })
check('validate passes', v.ok === true && v.message.includes('校验通过'), v.message)

// template vs instance: choosing a template creates a blank instance with a template snapshot
const packAdd = store.addExtension({ id: 'creature-pack', name: '怪物模板', extends: 'generic', categories: [
  { id: 'creature', name: '怪物', color: '#ef5350', glyph: '☠', defaultShape: 'point', fields: [
    { key: 'hp', label: '血量', type: 'number', default: 10, min: 1, max: 999, required: true },
    { key: 'kind', label: '类型', type: 'select', default: 'slime', options: [{ value: 'slime', label: '史莱姆' }, { value: 'dragon', label: '龙' }] },
  ] },
] })
const packRes = store.resolveExtensionFor(null, 'creature-pack')
check('template adds categories on fixed base template', packAdd.ok && packRes.ok && packRes.merged.chain.join('>') === 'generic>creature-pack' && packRes.merged.categoriesById.creature !== undefined && packRes.merged.categoriesById.region !== undefined, packRes.errors.join(';'))
const instA = store.createProject({ project: 'inst-a', title: '怪物模板实例', extension: 'creature-pack', width: 320, height: 240 })
check('choosing a template creates a blank instance with snapshot', instA.ok && store.loadBoard('inst-a').annotations.length === 0 && fs.existsSync(path.join(tmpRoot, 'inst-a', 'extensions', 'creature-pack.json')), JSON.stringify(instA.error ?? ''))
const instAExt = store.extensionForBoard('inst-a', store.loadBoard('inst-a'))
const instAAnn = await run({ action: 'add_annotation', project: 'inst-a', annotation: { category: 'creature', shape: { kind: 'point', x: 40, y: 50 }, title: '史莱姆', props: { hp: 8, kind: 'slime' } } })
check('instance uses template categories (base + creature)', instAExt.ok && instAExt.merged.categoriesById.creature !== undefined && instAAnn.ok && instAAnn.annotation.props.hp === 8, JSON.stringify(instAAnn.errors ?? instAAnn.message).slice(0, 160))
// modify the template in the template library: existing instance keeps its snapshot, new instance gets the new template
const packReplace = store.addExtension({ id: 'creature-pack', name: '植物模板', extends: 'generic', categories: [
  { id: 'plant', name: '植物', color: '#66bb6a', glyph: '✿', defaultShape: 'point', fields: [{ key: 'species', label: '种类', type: 'text', default: '' }] },
] })
const instAExt2 = store.extensionForBoard('inst-a', store.loadBoard('inst-a'))
const instB = store.createProject({ project: 'inst-b', title: '植物模板实例', extension: 'creature-pack', width: 320, height: 240 })
const instBExt = instB.ok ? store.extensionForBoard('inst-b', store.loadBoard('inst-b')) : { ok: false, merged: { categoriesById: {} } }
check('existing instance keeps snapshot; new instance uses updated template', packReplace.ok && instAExt2.ok && instAExt2.merged.categoriesById.creature !== undefined && instAExt2.merged.categoriesById.plant === undefined && instBExt.ok && instBExt.merged.categoriesById.plant !== undefined && instBExt.merged.categoriesById.creature === undefined)
// delete the template from the library: existing instance still validates; creating a new instance with it fails clearly
fs.rmSync(path.join(tmpRoot, 'extensions', 'creature-pack.json'), { force: true })
const instAExt3 = store.extensionForBoard('inst-a', store.loadBoard('inst-a'))
const instAValid = await run({ action: 'validate', project: 'inst-a' })
const instCFail = store.createProject({ project: 'inst-c', title: '缺失模板', extension: 'creature-pack', width: 100, height: 100 })
check('deleting template library entry breaks neither existing instance nor its validation', instAExt3.ok && instAExt3.merged.categoriesById.creature !== undefined && instAValid.ok === true, instAValid.message.slice(0, 140))
check('new instance with deleted template fails clearly', instCFail.ok === false && instCFail.error.includes('扩展模板不可用'), String(instCFail.error))

// 5) tools read/write
const lp = await run({ action: 'list_projects' })
check('tool list_projects', lp.ok && lp.message.includes('test-board'))
const boardTxt = await run({ action: 'get_board', project: 'test-board' })
check('tool get_board readable', boardTxt.ok && boardTxt.message.includes('测试标注板') && boardTxt.message.includes('测试点') && boardTxt.message.includes('更新后的说明') && boardTxt.message.includes('形状: point'), '')
const summ = await run({ action: 'summary', project: 'test-board', category: 'point' })
check('tool summary filter', summ.ok && summ.message.includes('过滤后 2 / 8'), summ.message.slice(0, 80))
const la = await run({ action: 'list_annotations', project: 'test-board', query: '椭圆' })
check('tool list_annotations query', la.ok && la.annotations.length === 1 && la.annotations[0].title === '椭圆区域')
const lx = await run({ action: 'list_extensions', project: 'test-board', detail: true })
check('tool list_extensions detail', lx.ok && lx.message.includes('generic') && lx.message.includes('forward=单向'), lx.message.slice(0, 120))
const addTool = await run({ action: 'add_annotation', project: 'test-board', annotation: { category: 'point', title: '测试点二', description: '路边设施', shape: { kind: 'point', x: 70, y: 40 }, props: { note: '补充说明' } } })
check('tool add_annotation', addTool.ok && addTool.annotation.title === '测试点二')
const badTool2 = await run({ action: 'add_annotation', project: 'test-board', annotation: { category: 'route', x: 10, y: 10, props: { direction: 'totally-bogus' } } })
check('tool add_annotation invalid select', badTool2.ok === false && badTool2.message.includes('不在可选项'), badTool2.message.slice(0, 100))
const updTool = await run({ action: 'update_annotation', project: 'test-board', id: addTool.annotation.id, patch: { title: '测试点二（更新）' } })
check('tool update_annotation', updTool.ok && updTool.annotation.title === '测试点二（更新）')
const cv = await run({ action: 'convert_coords', project: 'test-board', tileX: 10, tileY: 5 })
check('tool convert_coords tile->px', cv.ok && cv.message.includes('(160, 80)') && cv.message.includes('(168, 88)'), cv.message)
const cv2 = await run({ action: 'convert_coords', project: 'test-board', x: 168, y: 88 })
check('tool convert_coords px->tile', cv2.ok && cv2.message.includes('格 (10.5, 5.5)'), cv2.message)
const exportMd = await run({ action: 'export', project: 'test-board', format: 'markdown' })
check('tool export markdown', exportMd.ok && fs.existsSync(exportMd.file), exportMd.message)
const md = fs.readFileSync(exportMd.file, 'utf8')
check('markdown content', md.includes('# 测试标注板') && md.includes('## 标注类别定义') && md.includes('测试点') && md.includes('更新后的说明') && md.includes('更新后的属性'), '')
const exportSvg = await run({ action: 'export', project: 'test-board', format: 'svg' })
check('tool export svg', exportSvg.ok && fs.existsSync(exportSvg.file))
const svg = fs.readFileSync(exportSvg.file, 'utf8')
check('svg content', svg.includes('<svg') && svg.includes('../images/sample.png') && svg.includes('<rect') && svg.includes('<polygon') && svg.includes('<polyline') && svg.includes('marker-end'), '')
const exportJson = await run({ action: 'export', project: 'test-board', format: 'json' })
check('tool export json', exportJson.ok && JSON.parse(fs.readFileSync(exportJson.file, 'utf8')).annotations.length === 9)

// 6) custom extension via tool + global extension
const customExt = {
  id: 'my-food', name: '美食地图', description: 'test ext', extends: 'generic',
  grid: { cellWidth: 10, cellHeight: 10, originX: 0, originY: 0, label: '格' },
  palette: ['#ff9955'],
  categories: [{ id: 'dish', name: '菜品', color: '#ff9955', glyph: '✿', defaultShape: 'point', description: '好吃的东西', fields: [{ key: 'spicy', label: '辣度', type: 'select', options: [{ value: 'mild', label: '微辣' }, { value: 'hot', label: '特辣' }], default: 'mild' }, { key: 'rating', label: '评分', type: 'number', min: 1, max: 5, default: 3, step: 1 }] }],
}
const addExt = await run({ action: 'add_extension', extensionDef: customExt })
check('tool add_extension global', addExt.ok && fs.existsSync(path.join(tmpRoot, 'extensions', 'my-food.json')), addExt.message)
const created2 = await run({ action: 'create_project', project: 'food-map', title: '美食地图', extension: 'my-food' })
check('tool create_project custom ext', created2.ok && created2.board.extension === 'my-food')
const dish = await run({ action: 'add_annotation', project: 'food-map', annotation: { category: 'dish', title: '火锅', description: '特辣', shape: { kind: 'point', x: 5, y: 5 }, props: { spicy: 'hot' } } })
check('custom ext annotation', dish.ok && dish.annotation.props.spicy === 'hot' && dish.annotation.props.rating === 3, JSON.stringify(dish.errors ?? dish.message))
const foodRaw = store.loadBoard('food-map')
const foodAnnRaw = foodRaw.annotations.find(a => a.id === dish.annotation.id)
foodAnnRaw.props.rating = 99
store.saveBoard('food-map', foodRaw)
const vNum = await run({ action: 'validate', project: 'food-map' })
check('validate catches number above max', vNum.ok === false && vNum.message.includes('大于最大值'), vNum.message.slice(0, 180))
store.updateAnnotation('food-map', dish.annotation.id, { props: { rating: 3 } })
const badExt = await run({ action: 'add_extension', extensionDef: { id: 'broken', categories: [{ id: 'x', fields: [{ key: 'a', type: 'weird' }, { key: 'a', type: 'text' }] }] } })
check('bad field type/duplicate key handled', badExt.ok === false && badExt.message.includes('重复'), badExt.message.slice(0, 120))
const updBoard = await run({ action: 'update_board', project: 'test-board', patch: { title: '重命名', description: '新描述', extension: 'generic' } })
check('tool update_board', updBoard.ok && updBoard.board.title === '重命名' && updBoard.board.extension === 'generic', updBoard.message)

// 7) routes via mock req/res
const routes = createRoutes({ store, ctx: { get: (name) => (name === 'connection' ? { requestRejection: () => undefined } : undefined) } })
function callRoute(routePath, method, bodyObj, query = '') {
  return new Promise((resolve) => {
    const route = routes.find(r => r.path === routePath)
    if (!route) { resolve({ status: 404, json: null }); return }
    const req = new EventEmitter()
    req.method = method
    req.url = routePath + (query ? `?${query}` : '')
    req.destroy = () => {}
    const res = {
      statusCode: 0, headers: {}, chunks: [],
      setHeader(k, v) { this.headers[k.toLowerCase()] = v },
      end(buf) {
        if (buf !== undefined) this.chunks.push(Buffer.isBuffer(buf) ? buf : Buffer.from(String(buf)))
        const raw = Buffer.concat(this.chunks)
        let json = null
        try { json = JSON.parse(raw.toString('utf8')) } catch { /* not json */ }
        resolve({ status: this.statusCode, headers: this.headers, raw, json })
      },
    }
    route.handler(req, res)
    setTimeout(() => {
      if (method === 'POST') {
        const payload = Buffer.from(JSON.stringify(bodyObj ?? {}), 'utf8')
        req.emit('data', payload)
        req.emit('end')
      } else {
        req.emit('end')
      }
    }, 0)
  })
}
const rProjects = await callRoute('/dsh-plane-annot/projects', 'GET')
check('route projects', rProjects.status === 200 && rProjects.json.ok && rProjects.json.projects.length >= 2, 'n=' + rProjects.json?.projects?.length)
const rBoard = await callRoute('/dsh-plane-annot/board', 'GET', null, 'project=test-board')
check('route board', rBoard.status === 200 && rBoard.json.ok && rBoard.json.extension.id === 'generic' && rBoard.json.board.annotations.length === 9, rBoard.json?.extension?.id + ' n=' + rBoard.json?.board?.annotations?.length)
const rSave = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'test-board', board: rBoard.json.board, baseRevision: rBoard.json.board.meta.revision })
check('route board save', rSave.status === 200 && rSave.json.ok && rSave.json.revision >= 1, JSON.stringify(rSave.json).slice(0, 120))
const rConflict = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'test-board', board: rBoard.json.board, baseRevision: 0 })
check('route board save conflict 409', rConflict.status === 409 && rConflict.json.code === 'conflict', String(rConflict.status) + ' ' + rConflict.json?.code)
const rForce = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'test-board', board: rSave.json.board, baseRevision: 0, force: true })
check('route board force save', rForce.status === 200 && rForce.json.ok, String(rForce.status))
const badBoard = JSON.parse(JSON.stringify(rForce.json.board))
badBoard.annotations.push({ id: 'a-bad-shape', category: 'route', type: 'rect', shape: { kind: 'rect', x: 0, y: 0, w: 0, h: 0 }, title: '坏形状', description: '', tags: [], color: '#64b5f6', layer: 'objects', props: { direction: 'bogus' } })
const rInvalid = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'test-board', board: badBoard, force: true })
check('route board save validates annotations', rInvalid.status === 400 && rInvalid.json.code === 'invalid' && rInvalid.json.errors.join(';').includes('坏形状'), String(rInvalid.status) + ' ' + JSON.stringify(rInvalid.json).slice(0, 120))
// validate tool: inject a bad shape + out-of-range prop directly into board.json and check findings
const diskBoard = store.loadBoard('test-board')
diskBoard.annotations.push({ id: 'a-bad2', category: 'route', type: 'rect', shape: { kind: 'rect', x: 1, y: 2, w: 0, h: 0 }, title: '坏形状2', description: '', tags: [], color: 'red', layer: 'objects', props: { direction: 'bogus' } })
fs.writeFileSync(path.join(tmpRoot, 'test-board', 'board.json'), JSON.stringify(diskBoard, null, 2))
const vBad = await run({ action: 'validate', project: 'test-board' })
check('validate catches bad shape/color/range', vBad.ok === false && vBad.message.includes('颜色不是') && vBad.message.includes('形状无效：rect 的 w、h 必须大于 0') && vBad.message.includes('不在可选项'), vBad.message.slice(0, 260))
// restore a clean board
store.saveBoard('test-board', rForce.json.board)
const rBoardClean = await callRoute('/dsh-plane-annot/board', 'GET', null, 'project=test-board')
const bgRes = await callRoute('/dsh-plane-annot/background', 'POST', { project: 'test-board', filename: 'bg2.png', dataUrl: `data:image/png;base64,${png.toString('base64')}`, fitCanvas: false })
check('route background upload', bgRes.status === 200 && bgRes.json.ok && bgRes.json.image.src === 'images/bg2.png', JSON.stringify(bgRes.json).slice(0, 140))
const fileRes = await callRoute('/dsh-plane-annot/file', 'GET', null, 'project=test-board&path=images/bg2.png')
check('route file', fileRes.status === 200 && fileRes.headers['content-type'] === 'image/png' && fileRes.raw.length === png.length)
const rCreate = await callRoute('/dsh-plane-annot/projects/create', 'POST', { project: 'route-board', title: '路由板' })
check('route project create', rCreate.status === 200 && rCreate.json.ok && rCreate.json.board.id === 'route-board')
const rExport = await callRoute('/dsh-plane-annot/export', 'POST', { project: 'test-board', format: 'markdown' })
check('route export', rExport.status === 200 && rExport.json.ok && rExport.json.relPath === 'exports/test-board.md')
const rRej = createRoutes({ store, ctx: { get: () => ({ requestRejection: () => 403 }) } })
const rej = await new Promise((resolve) => {
  const req = new EventEmitter(); req.method = 'GET'; req.url = '/dsh-plane-annot/projects'; req.destroy = () => {}
  const res = { statusCode: 0, setHeader() {}, end() { resolve(this.statusCode) } }
  rRej[0].handler(req, res)
})
check('route rejection honored', rej === 403)
const rBadProj = await callRoute('/dsh-plane-annot/board', 'GET', null, 'project=..%2Fevil')
check('route traversal rejected', rBadProj.status === 400 || rBadProj.status === 404, String(rBadProj.status))

// 7.5) independent timelines (explicit annotation refs + notes) + offset direction + board references
const tlCreate = await run({ action: 'create_project', project: 'tl-board', title: '剧情时间轴', extension: 'generic', width: 800, height: 600 })
check('create timeline board', tlCreate.ok)
const tlReg = await run({ action: 'add_annotation', project: 'tl-board', annotation: { category: 'timeline_zone', shape: { kind: 'rect', x: 100, y: 100, w: 300, h: 200 }, title: '示例过场', description: '测试过场区域' } })
check('timeline_zone is a plain area category now', tlReg.ok && tlReg.annotation.timelineRegion === undefined && tlReg.annotation.time === undefined, JSON.stringify(tlReg.errors ?? tlReg.annotation))
const tlA = await run({ action: 'add_annotation', project: 'tl-board', annotation: { category: 'note', shape: { kind: 'point', x: 150, y: 150 }, title: '第一拍台词', description: '4 句台词', offset: { distance: 64, angle: 90, note: '向下的偏移' }, props: { note: '台词说明' } } })
check('add annotation with offset distance/angle + note', tlA.ok && tlA.annotation.offset.dx === 0 && tlA.annotation.offset.dy === 64 && tlA.annotation.offset.note === '向下的偏移', JSON.stringify(tlA.errors ?? tlA.annotation.offset))
const tlB = await run({ action: 'add_annotations', project: 'tl-board', annotations: [
  { category: 'note', shape: { kind: 'point', x: 200, y: 200 }, title: '第二拍', offset: { dx: -48, dy: -24, note: '第二拍偏移' } },
  { category: 'point', shape: { kind: 'point', x: 260, y: 220 }, title: '恒定元素（不引用）', props: { note: '无需时间轴' } },
  { category: 'note', shape: { kind: 'point', x: 700, y: 500 }, title: '区域外元素（不引用）' },
] })
check('batch annotations for timeline board', tlB.ok && tlB.added.length === 3, JSON.stringify(tlB.errors))
const tlBoard0 = store.loadBoard('tl-board')
const annByTitle = (bd, title) => bd.annotations.find(a => a.title === title)
const tlFirst = annByTitle(tlBoard0, '第一拍台词')
const tlSecond = annByTitle(tlBoard0, '第二拍')
const tlConstant = annByTitle(tlBoard0, '恒定元素（不引用）')
const tlAdd = await run({ action: 'add_timeline', project: 'tl-board', title: '时间轴一', description: '只引用需要的标注', regionId: tlReg.annotation.id })
check('create independent timeline (title/description/regionId)', tlAdd.ok && tlAdd.timeline.id && tlAdd.timeline.items.length === 0 && tlAdd.timeline.regionId === tlReg.annotation.id, JSON.stringify(tlAdd.errors ?? tlAdd.message))
const tlId = tlAdd.timeline.id
const tlItem1 = await run({ action: 'add_timeline_item', project: 'tl-board', timelineId: tlId, annotationId: tlFirst.id, start: 0.8, duration: 5, note: '第一拍说明：进入地图 0.8 秒' })
check('add explicit timeline item with note', tlItem1.ok && tlItem1.item.start === 0.8 && tlItem1.item.duration === 5 && tlItem1.item.note.includes('第一拍说明'), JSON.stringify(tlItem1.errors ?? tlItem1.item))
const tlItem2 = await run({ action: 'add_timeline_item', project: 'tl-board', timelineId: tlId, annotationId: tlSecond.id })
check('timeline item defaults: start after last end, duration 3', tlItem2.ok && tlItem2.item.start === 5.8 && tlItem2.item.duration === 3, JSON.stringify(tlItem2.errors ?? tlItem2.item))
const tlItemDup = await run({ action: 'add_timeline_item', project: 'tl-board', timelineId: tlId, annotationId: tlFirst.id })
check('duplicate annotation in same timeline rejected', tlItemDup.ok === false && tlItemDup.message.includes('已在这条时间轴中引用'), tlItemDup.message.slice(0, 120))
const tlItem3 = await run({ action: 'add_timeline_item', project: 'tl-board', timelineId: tlId, annotationId: tlConstant.id, start: 1, duration: 1 })
const tlRemoveConst = await run({ action: 'remove_timeline_item', project: 'tl-board', timelineId: tlId, itemId: tlItem3.item.id })
check('select subset: constant element can be added then removed', tlItem3.ok && tlRemoveConst.ok, JSON.stringify(tlItem3.errors ?? ''))
const tlView = await run({ action: 'timeline', project: 'tl-board' })
check('timeline lists only explicitly referenced annotations with notes', tlView.ok && tlView.timelines.length === 1 && tlView.timelines[0].count === 2 && tlView.message.includes('第一拍台词') && tlView.message.includes('第一拍说明') && tlView.message.includes('第二拍') && !tlView.message.includes('恒定元素') && !tlView.message.includes('区域外元素'), tlView.message.slice(0, 420))
const tlOne = await run({ action: 'timeline', project: 'tl-board', id: tlId })
check('timeline action by id', tlOne.ok && tlOne.timelines.length === 1 && tlOne.timelines[0].id === tlId, tlOne.message.slice(0, 180))
const tlUpdItem = await run({ action: 'update_timeline_item', project: 'tl-board', timelineId: tlId, itemId: tlItem1.item.id, patch: { start: 1, duration: 4, note: '更新后的第一拍说明' } })
check('update timeline item start/duration/note', tlUpdItem.ok && tlUpdItem.item.start === 1 && tlUpdItem.item.duration === 4 && tlUpdItem.item.note === '更新后的第一拍说明', JSON.stringify(tlUpdItem.errors ?? tlUpdItem.item))
const tlBadDur = await run({ action: 'update_timeline_item', project: 'tl-board', timelineId: tlId, itemId: tlItem1.item.id, patch: { duration: -1 } })
check('invalid timeline item duration rejected', tlBadDur.ok === false && tlBadDur.message.includes('duration'), tlBadDur.message.slice(0, 120))
const tlUpd = await run({ action: 'update_timeline', project: 'tl-board', id: tlId, patch: { title: '过场时间轴', description: '更新说明' } })
check('update timeline title/description', tlUpd.ok && tlUpd.timeline.title === '过场时间轴' && tlUpd.timeline.description === '更新说明', JSON.stringify(tlUpd.errors ?? tlUpd.timeline))
const tlGet = await run({ action: 'get_annotation', project: 'tl-board', id: tlFirst.id })
check('annotation text lists timeline references with note', tlGet.ok && tlGet.message.includes('时间轴引用') && tlGet.message.includes('过场时间轴') && tlGet.message.includes('更新后的第一拍说明') && tlGet.message.includes('偏移方向指示'), tlGet.message.slice(0, 340))
const tlVal = await run({ action: 'validate', project: 'tl-board' })
check('validate timeline board ok', tlVal.ok === true, tlVal.message.slice(0, 260))
const tlExpMd = await run({ action: 'export', project: 'tl-board', format: 'markdown' })
const tlMd = fs.readFileSync(tlExpMd.file, 'utf8')
check('markdown timeline section + notes', tlMd.includes('## 时间轴') && tlMd.includes('### 过场时间轴') && tlMd.includes('更新后的第一拍说明') && tlMd.includes('时间轴引用') && tlMd.includes('偏移方向指示'), tlMd.slice(0, 160))
const tlExpSvg = await run({ action: 'export', project: 'tl-board', format: 'svg' })
const tlSvg = fs.readFileSync(tlExpSvg.file, 'utf8')
check('svg timeline/offset marks', tlSvg.includes('stroke-dasharray="12 8"') && tlSvg.includes('marker-end="url(#pa-arrow)"') && tlSvg.includes('↗') && tlSvg.includes('⏱ 示例过场'), tlSvg.slice(0, 160))
// legacy migration: old timelineRegion + time -> explicit timeline containing only timed annotations; constant ones excluded
const legacyBoard = schema.normalizeBoard({ id: 'legacy', title: '旧数据', annotations: [
  { id: 'lr', category: 'timeline_zone', type: 'rect', shape: { kind: 'rect', x: 0, y: 0, w: 200, h: 200 }, title: '旧区域', timelineRegion: true },
  { id: 'la', category: 'note', type: 'point', shape: { kind: 'point', x: 10, y: 10 }, title: '带时间', time: { start: 2, duration: 4 } },
  { id: 'lc', category: 'point', type: 'point', shape: { kind: 'point', x: 20, y: 20 }, title: '恒定点' },
] })
check('legacy timelineRegion/time migrates to explicit timeline (only timed items)', legacyBoard.timelines.length === 1 && legacyBoard.timelines[0].items.length === 1 && legacyBoard.timelines[0].items[0].annotationId === 'la' && legacyBoard.timelines[0].regionId === 'lr' && legacyBoard.annotations.every(a => a.time === undefined && a.timelineRegion === undefined), JSON.stringify(legacyBoard.timelines))
// route save accepts timelines; rejects timeline referencing missing annotation
const tlDisk = store.loadBoard('tl-board')
const rTlSave = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'tl-board', board: tlDisk, baseRevision: tlDisk.meta.revision })
check('route save accepts timelines + offsets', rTlSave.status === 200 && rTlSave.json.ok && rTlSave.json.board.timelines.length === 1, JSON.stringify(rTlSave.json).slice(0, 160))
const badTlBoard = JSON.parse(JSON.stringify(tlDisk))
badTlBoard.timelines[0].items.push({ id: 'ti-bad', annotationId: 'missing-ann', start: 0, duration: 1, note: '' })
const rTlBad = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'tl-board', board: badTlBoard, baseRevision: rTlSave.json.revision })
check('route save rejects timeline referencing missing annotation', rTlBad.status === 400 && rTlBad.json.errors.join(';').includes('引用的标注不存在'), JSON.stringify(rTlBad.json).slice(0, 180))
// board references (引用其它标注板作为修改参考)
const refAdd = await run({ action: 'add_reference', project: 'tl-board', target: 'test-board', note: '修改本板前参考测试板的类别与写法' })
check('add board reference', refAdd.ok && refAdd.reference.project === 'test-board' && refAdd.reference.note.includes('参考'), JSON.stringify(refAdd.errors ?? refAdd.message))
const refDup = await run({ action: 'add_reference', project: 'tl-board', target: 'test-board', note: '重复' })
check('duplicate reference rejected', refDup.ok === false && refDup.message.includes('已经引用过'), refDup.message.slice(0, 120))
const refSelf = await run({ action: 'add_reference', project: 'tl-board', target: 'tl-board', note: '自身' })
check('self reference rejected', refSelf.ok === false && refSelf.message.includes('自身'), refSelf.message.slice(0, 120))
const refMissing = await run({ action: 'add_reference', project: 'tl-board', target: 'no-such-board', note: '缺失' })
check('reference to missing board rejected', refMissing.ok === false && refMissing.message.includes('不存在'), refMissing.message.slice(0, 120))
const refsList = await run({ action: 'list_references', project: 'tl-board' })
check('list references', refsList.ok && refsList.references.length === 1 && refsList.message.includes('test-board') && refsList.message.includes('参考'), refsList.message.slice(0, 180))
const tlSum = await run({ action: 'summary', project: 'tl-board' })
check('summary lists references + explicit timelines', tlSum.ok && tlSum.message.includes('引用标注板') && tlSum.message.includes('test-board') && tlSum.message.includes('时间轴（显式引用标注') && tlSum.message.includes('更新后的第一拍说明'), tlSum.message.slice(0, 320))
const refUpd = await run({ action: 'update_reference', project: 'tl-board', id: refAdd.reference.id, patch: { note: '更新后的参考说明' } })
check('update reference note', refUpd.ok && refUpd.reference.note === '更新后的参考说明', JSON.stringify(refUpd.errors ?? refUpd.reference))
const tlBundle = await run({ action: 'export_bundle', project: 'tl-board' })
const tlImport = await run({ action: 'import_bundle', project: 'tl-board-imported', path: tlBundle.file })
const tlImBoard = tlImport.ok ? store.loadBoard('tl-board-imported') : null
check('bundle roundtrip preserves timelines + references', tlImport.ok && tlImBoard.timelines.length === 1 && tlImBoard.timelines[0].items.length === 2 && tlImBoard.timelines[0].items.some(it => it.note.includes('更新后的第一拍说明')) && tlImBoard.references.length === 1 && tlImBoard.references[0].project === 'test-board', JSON.stringify(tlImport.errors ?? ''))
const refDel = await run({ action: 'delete_reference', project: 'tl-board', id: refAdd.reference.id })
check('delete reference', refDel.ok && store.loadBoard('tl-board').references.length === 0)
const tlDel = await run({ action: 'delete_timeline', project: 'tl-board', id: tlId })
check('delete timeline keeps annotations', tlDel.ok && store.loadBoard('tl-board').timelines.length === 0 && store.loadBoard('tl-board').annotations.length === 5, 'n=' + store.loadBoard('tl-board').annotations.length)
// dangling reference is a validation warning
const refWarnBoard = store.loadBoard('tl-board')
refWarnBoard.references.push({ id: 'r-dangling', project: 'ghost-board', note: 'missing', author: 'manual', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' })
store.saveBoard('tl-board', refWarnBoard)
const tlValWarn = await run({ action: 'validate', project: 'tl-board' })
check('validate warns missing referenced board', tlValWarn.ok === true && tlValWarn.warnings.some(w => w.includes('被引用的标注板不存在')), JSON.stringify(tlValWarn.warnings))

// 7.54) timeline region scoped references: internal hierarchy (drill-down) + external references
const tnCreate = await run({ action: 'create_project', project: 'tl-nested', title: '时间轴层级', extension: 'generic', width: 800, height: 600 })
const tnR = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'region', shape: { kind: 'rect', x: 0, y: 0, w: 400, h: 300 }, title: '关卡区域' } })
const tnA = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'region', shape: { kind: 'rect', x: 40, y: 40, w: 160, h: 120 }, title: 'A 子区域' } })
const tnB = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'region', shape: { kind: 'rect', x: 230, y: 40, w: 120, h: 100 }, title: 'B 子区域', parentId: tnR.annotation.id } })
const tnC = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'point', shape: { kind: 'point', x: 100, y: 100 }, title: 'C 更深点', parentId: tnA.annotation.id } })
const tnD = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'point', shape: { kind: 'point', x: 280, y: 80 }, title: 'D 点在B', parentId: tnB.annotation.id } })
const tnE = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'point', shape: { kind: 'point', x: 600, y: 50 }, title: 'E 区域外' } })
const tnX = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'region', shape: { kind: 'rect', x: 480, y: 40, w: 80, h: 80 }, title: 'X 外部区域' } })
const tnF = await run({ action: 'add_annotation', project: 'tl-nested', annotation: { category: 'point', shape: { kind: 'point', x: 500, y: 60 }, title: 'F 外部子级', parentId: tnX.annotation.id } })
check('create nested timeline board', tnCreate.ok && tnR.ok && tnA.ok && tnB.ok && tnC.ok && tnD.ok && tnE.ok && tnX.ok && tnF.ok, JSON.stringify([tnC.errors, tnD.errors]))
const tnTl = await run({ action: 'add_timeline', project: 'tl-nested', title: '层级时间轴', regionId: tnR.annotation.id })
check('create scoped timeline', tnTl.ok && tnTl.timeline.regionId === tnR.annotation.id, JSON.stringify(tnTl.errors ?? tnTl.message))
const tnTlId = tnTl.timeline.id
const tnBoard = store.loadBoard('tl-nested')
const tnH = schema.timelineRegionHierarchy(tnBoard, tnR.annotation.id)
check('timeline region hierarchy: internal descendants nested level by level', tnH.ok && [tnA.annotation.id, tnB.annotation.id, tnC.annotation.id, tnD.annotation.id].every(id => tnH.internalIds.has(id)) && !tnH.internalIds.has(tnR.annotation.id) && !tnH.internalIds.has(tnE.annotation.id) && !tnH.internalIds.has(tnX.annotation.id) && !tnH.internalIds.has(tnF.annotation.id), JSON.stringify(Array.from(tnH.internalIds)))
check('hierarchy parents/children for drill-down', tnH.parentOf.get(tnA.annotation.id) === tnR.annotation.id && tnH.parentOf.get(tnB.annotation.id) === tnR.annotation.id && tnH.parentOf.get(tnC.annotation.id) === tnA.annotation.id && tnH.parentOf.get(tnD.annotation.id) === tnB.annotation.id && JSON.stringify(tnH.childrenOf.get(tnR.annotation.id)) === JSON.stringify([tnA.annotation.id, tnB.annotation.id]) && JSON.stringify(tnH.childrenOf.get(tnA.annotation.id)) === JSON.stringify([tnC.annotation.id]) && JSON.stringify(tnH.childrenOf.get(tnB.annotation.id)) === JSON.stringify([tnD.annotation.id]))
const tnOutNoExt = await run({ action: 'add_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnE.annotation.id })
check('external annotation rejected without external:true', tnOutNoExt.ok === false && tnOutNoExt.message.includes('不在时间轴区域') && tnOutNoExt.message.includes('external:true'), tnOutNoExt.message.slice(0, 160))
const tnOutExt = await run({ action: 'add_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnE.annotation.id, external: true, start: 10, duration: 2, note: '外部引用说明' })
check('external annotation accepted with external:true', tnOutExt.ok && tnOutExt.item.external === true, JSON.stringify(tnOutExt.errors ?? tnOutExt.item))
const tnSelf = await run({ action: 'add_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnR.annotation.id })
check('timeline region itself cannot be referenced', tnSelf.ok === false && tnSelf.message.includes('不能引用关联区域自身'), tnSelf.message.slice(0, 140))
const tnCRef = await run({ action: 'add_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnC.annotation.id, note: '子区域内部点' })
const tnDItem = await run({ action: 'add_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnD.annotation.id })
check('internal nested annotations can be referenced by default', tnCRef.ok && tnDItem.ok && !tnCRef.item.external && !tnDItem.item.external, JSON.stringify(tnCRef.errors ?? tnDItem.errors))
const tnOutOff = await run({ action: 'update_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnE.annotation.id, external: false })
check('update external annotation to internal without external flag rejected', tnOutOff.ok === false && tnOutOff.message.includes('external:true'), tnOutOff.message.slice(0, 140))
const tnCOver = await run({ action: 'update_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnC.annotation.id, external: true })
check('internal item can be stored with external:true but validate warns', tnCOver.ok === true && tnCOver.item.external === true)
const tnVal1 = await run({ action: 'validate', project: 'tl-nested' })
check('validate warns internal item marked external', tnVal1.ok === true && tnVal1.warnings.some(w => w.includes('不需要标记 external:true')), JSON.stringify(tnVal1.warnings))
const tnCFix = await run({ action: 'update_timeline_item', project: 'tl-nested', timelineId: tnTlId, annotationId: tnC.annotation.id, external: false })
check('fix internal item external flag', tnCFix.ok && tnCFix.item.external === undefined)
const tnView = await run({ action: 'timeline', project: 'tl-nested' })
check('timeline output marks external reference', tnView.ok && tnView.message.includes('外部引用') && tnView.message.includes('E 区域外') && tnView.timelines[0].items.some(it => it.annotationId === tnE.annotation.id && it.external === true), tnView.message.slice(0, 260))
const tnSum = await run({ action: 'summary', project: 'tl-nested' })
check('summary marks external timeline item', tnSum.ok && tnSum.message.includes('外部引用'), tnSum.message.slice(0, 260))
const tnMdExp = await run({ action: 'export', project: 'tl-nested', format: 'markdown' })
const tnMd = fs.readFileSync(tnMdExp.file, 'utf8')
check('markdown marks external timeline item', tnMd.includes('（外部引用）') && tnMd.includes('外部引用说明'), tnMd.slice(0, 200))
// changing regionId auto-classifies existing items
const tnClearRegion = await run({ action: 'update_timeline', project: 'tl-nested', id: tnTlId, patch: { regionId: '' } })
check('clearing region resets external flags', tnClearRegion.ok && store.loadBoard('tl-nested').timelines[0].items.every(it => it.external !== true), JSON.stringify(tnClearRegion.errors ?? ''))
const tnSetRegion = await run({ action: 'update_timeline', project: 'tl-nested', id: tnTlId, patch: { regionId: tnR.annotation.id } })
const tnAfterRegion = store.loadBoard('tl-nested').timelines[0]
check('setting region auto-marks outside items external and keeps internal', tnSetRegion.ok && tnAfterRegion.items.find(it => it.annotationId === tnE.annotation.id)?.external === true && !tnAfterRegion.items.find(it => it.annotationId === tnC.annotation.id)?.external && !tnAfterRegion.items.find(it => it.annotationId === tnD.annotation.id)?.external, JSON.stringify(tnAfterRegion.items))
const tnVal2 = await run({ action: 'validate', project: 'tl-nested' })
check('validate scoped timeline ok after auto-classification', tnVal2.ok === true, tnVal2.message.slice(0, 220))
// add_timeline with items: outside item needs external
const tnBadItems = await run({ action: 'add_timeline', project: 'tl-nested', title: '坏外部', regionId: tnR.annotation.id, items: [{ annotationId: tnE.annotation.id, start: 0, duration: 1 }] })
check('add_timeline with outside item without external rejected', tnBadItems.ok === false && tnBadItems.message.includes('external:true'), tnBadItems.message.slice(0, 160))

// 7.55) physical arrow links + waypoints (knowledge-graph links rendered as straight physical arrows with bend points)
const pathCreate = await run({ action: 'create_project', project: 'path-board', title: '物理箭头', extension: 'generic', width: 400, height: 300 })
const pA = await run({ action: 'add_annotation', project: 'path-board', annotation: { category: 'point', shape: { kind: 'point', x: 40, y: 40 }, title: '起点 A' } })
const pB = await run({ action: 'add_annotation', project: 'path-board', annotation: { category: 'point', shape: { kind: 'point', x: 340, y: 40 }, title: '终点 B' } })
const pC = await run({ action: 'add_annotation', project: 'path-board', annotation: { category: 'point', shape: { kind: 'point', x: 340, y: 240 }, title: '终点 C' } })
check('create physical-link board', pathCreate.ok && pA.ok && pB.ok && pC.ok)
const lPhys = await run({ action: 'add_link', project: 'path-board', from: pA.annotation.id, to: pB.annotation.id, label: '路径关系', physical: true, waypoints: [{ x: 190, y: 40 }] })
check('add physical link with waypoint', lPhys.ok && lPhys.link.physical === true && lPhys.link.waypoints.length === 1 && lPhys.link.waypoints[0].x === 190, JSON.stringify(lPhys.errors ?? lPhys.link))
const lGraph = await run({ action: 'add_link', project: 'path-board', from: pB.annotation.id, to: pC.annotation.id, label: '仅图谱关系', physical: false })
check('add non-physical link', lGraph.ok && lGraph.link.physical === false, JSON.stringify(lGraph.errors ?? lGraph.link))
const pathSvgExp = await run({ action: 'export', project: 'path-board', format: 'svg' })
const pathSvg = fs.readFileSync(pathSvgExp.file, 'utf8')
check('svg draws physical straight link with waypoint, skips non-physical', pathSvg.includes(`data-link-id="${lPhys.link.id}"`) && pathSvg.includes('L 190 40') && !pathSvg.includes(`data-link-id="${lGraph.link.id}"`), pathSvg.slice(0, 260))
const pathSum = await run({ action: 'summary', project: 'path-board' })
check('summary marks waypoints + graph-only links', pathSum.ok && pathSum.message.includes('折点 1 个') && pathSum.message.includes('仅图谱，无物理箭头'), pathSum.message.slice(0, 320))
const lPhysUpd = await run({ action: 'update_link', project: 'path-board', id: lPhys.link.id, patch: { waypoints: [{ x: 120, y: 120 }, { x: 190, y: 40 }] } })
check('update link waypoints keeps physical', lPhysUpd.ok && lPhysUpd.link.physical === true && lPhysUpd.link.waypoints.length === 2, JSON.stringify(lPhysUpd.errors ?? lPhysUpd.link))
const lPhysClear = await run({ action: 'update_link', project: 'path-board', id: lPhys.link.id, patch: { waypoints: null } })
check('update link waypoints null clears bend points', lPhysClear.ok && lPhysClear.link.waypoints === undefined, JSON.stringify(lPhysClear.link))
const lBadWay = await run({ action: 'add_link', project: 'path-board', from: pA.annotation.id, to: pC.annotation.id, label: '坏折点', waypoints: [{ x: 'a', y: 1 }] })
check('invalid waypoint rejected', lBadWay.ok === false && lBadWay.message.includes('waypoints'), lBadWay.message.slice(0, 140))
const lValGraph = await run({ action: 'validate', project: 'path-board' })
check('validate path board ok', lValGraph.ok === true, lValGraph.message.slice(0, 180))

// 7.6) arrow links (arrows between any two annotations, freely configured meaning)
const lkCreate = await run({ action: 'create_project', project: 'links-board', title: '箭头连线', extension: 'generic', width: 400, height: 300 })
check('create links board', lkCreate.ok)
const lkA = await run({ action: 'add_annotation', project: 'links-board', annotation: { category: 'point', shape: { kind: 'point', x: 40, y: 40 }, title: '怪物 A', description: '一只怪物' } })
const lkB = await run({ action: 'add_annotation', project: 'links-board', annotation: { category: 'point', shape: { kind: 'point', x: 160, y: 90 }, title: '补给点 B', description: '一箱补给' } })
check('link setup annotations', lkA.ok && lkB.ok)
const lkAdd = await run({ action: 'add_link', project: 'links-board', link: { from: lkA.annotation.id, to: lkB.annotation.id, label: '会追向', description: '怪物 A 发现玩家后会冲向补给点 B 附近', bidirectional: false } })
check('tool add_link nested object', lkAdd.ok && lkAdd.link.id && lkAdd.link.label === '会追向' && lkAdd.link.color === '#ffd166' && lkAdd.link.bidirectional === false, JSON.stringify(lkAdd.errors ?? lkAdd.link))
const lkAdd2 = await run({ action: 'add_link', project: 'links-board', from: lkB.annotation.id, to: lkA.annotation.id, label: '补给 B 吸引', description: 'B 的亮光吸引 A', bidirectional: true, dashed: true, color: '#4dd0e1' })
check('tool add_link top-level params bidirectional/dashed/color', lkAdd2.ok && lkAdd2.link.bidirectional === true && lkAdd2.link.dashed === true && lkAdd2.link.color === '#4dd0e1', JSON.stringify(lkAdd2.errors ?? lkAdd2.link))
const lkBad1 = await run({ action: 'add_link', project: 'links-board', from: lkA.annotation.id, to: lkA.annotation.id, label: '自连' })
check('link self rejected', lkBad1.ok === false && lkBad1.message.includes('不能是同一个标注'), lkBad1.message.slice(0, 120))
const lkBad2 = await run({ action: 'add_link', project: 'links-board', from: lkA.annotation.id, to: 'nope' })
check('link missing endpoint rejected', lkBad2.ok === false && lkBad2.message.includes('标注不存在'), lkBad2.message.slice(0, 120))
const lkUpd = await run({ action: 'update_link', project: 'links-board', id: lkAdd.link.id, patch: { label: '追击', description: 'A 会追着 B 走', dashed: true } })
check('tool update_link keeps from/to', lkUpd.ok && lkUpd.link.label === '追击' && lkUpd.link.description === 'A 会追着 B 走' && lkUpd.link.dashed === true && lkUpd.link.from === lkA.annotation.id && lkUpd.link.to === lkB.annotation.id, JSON.stringify(lkUpd.errors ?? lkUpd.link))
const lkList = await run({ action: 'list_links', project: 'links-board', from: lkA.annotation.id })
check('tool list_links filter', lkList.ok && lkList.links.length === 1 && lkList.message.includes('追击'), lkList.message.slice(0, 160))
const lkGet = await run({ action: 'get_annotation', project: 'links-board', id: lkA.annotation.id })
check('annotation text lists related links', lkGet.ok && lkGet.message.includes('箭头连线') && lkGet.message.includes('追击') && lkGet.message.includes('补给点 B'), lkGet.message.slice(0, 300))
const lkSum = await run({ action: 'summary', project: 'links-board' })
check('summary lists links', lkSum.ok && lkSum.message.includes('箭头连线（2 条）') && lkSum.message.includes('追击'), lkSum.message.slice(0, 300))
const lkVal = await run({ action: 'validate', project: 'links-board' })
check('validate links ok', lkVal.ok === true, lkVal.message.slice(0, 200))
const lkEmpty = await run({ action: 'add_link', project: 'links-board', from: lkB.annotation.id, to: lkA.annotation.id, label: '' })
check('add link without meaning ok', lkEmpty.ok)
const lkVal2 = await run({ action: 'validate', project: 'links-board' })
check('validate warns links without meaning', lkVal2.ok === true && lkVal2.warnings.some(w => w.includes('语义 label') && w.includes('为空')), JSON.stringify(lkVal2.warnings).slice(0, 200))
const lkDel2 = await run({ action: 'delete_link', project: 'links-board', id: lkEmpty.link.id })
check('tool delete_link', lkDel2.ok)
const lkMd = await run({ action: 'export', project: 'links-board', format: 'markdown' })
const lkMdText = fs.readFileSync(lkMd.file, 'utf8')
check('markdown links section', lkMdText.includes('## 箭头连线') && lkMdText.includes('追击') && lkMdText.includes('补给 B 吸引') && lkMdText.includes('补给点 B') && lkMdText.includes('双向'), lkMdText.slice(0, 200))
const lkSvg = await run({ action: 'export', project: 'links-board', format: 'svg' })
const lkSvgText = fs.readFileSync(lkSvg.file, 'utf8')
check('svg links drawn', lkSvgText.includes('data-link-id=') && lkSvgText.includes('marker-start="url(#pa-arrow)"') && lkSvgText.includes('追击') && lkSvgText.includes('<path d="M 40 40 L'), lkSvgText.slice(0, 200))
const lkJson = await run({ action: 'export', project: 'links-board', format: 'json' })
const lkJsonBoard = JSON.parse(fs.readFileSync(lkJson.file, 'utf8'))
check('json export keeps links', Array.isArray(lkJsonBoard.links) && lkJsonBoard.links.length === 2 && lkJsonBoard.links[0].label === '追击')
const lkDisk = store.loadBoard('links-board')
const rLkSave = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'links-board', board: lkDisk, baseRevision: lkDisk.meta.revision })
check('route save accepts links', rLkSave.status === 200 && rLkSave.json.board.links.length === 2 && rLkSave.json.board.links[0].label === '追击', JSON.stringify(rLkSave.json).slice(0, 160))
const badLkBoard = JSON.parse(JSON.stringify(lkDisk))
badLkBoard.links.push({ id: 'l-bad', from: lkA.annotation.id, to: 'missing-id', label: 'bad' })
const rLkBad = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'links-board', board: badLkBoard, baseRevision: rLkSave.json.revision })
check('route save rejects bad link', rLkBad.status === 400 && rLkBad.json.errors.join(';').includes('标注不存在'), JSON.stringify(rLkBad.json).slice(0, 160))
const lkColor = await run({ action: 'add_link', project: 'links-board', from: lkA.annotation.id, to: lkB.annotation.id, label: '颜色测试', color: 'red' })
check('link invalid color falls back to #ffd166', lkColor.ok && lkColor.link.color === '#ffd166', JSON.stringify(lkColor.errors ?? lkColor.link))
const lkDel = await run({ action: 'delete_annotation', project: 'links-board', id: lkB.annotation.id })
const lkAfter = store.loadBoard('links-board')
check('deleting annotation removes its links', lkDel.ok && lkAfter.links.length === 0 && lkAfter.annotations.length === 1, JSON.stringify(lkAfter.links))

// 7.7) many-to-many arrow links (one annotation pointing to several others, several pointing to one)
const fanCreate = await run({ action: 'create_project', project: 'fan-board', title: '多对多箭头', extension: 'generic', width: 400, height: 300 })
check('create fan-out board', fanCreate.ok)
const fanA = await run({ action: 'add_annotation', project: 'fan-board', annotation: { category: 'point', shape: { kind: 'point', x: 50, y: 50 }, title: '中心 A' } })
const fanB = await run({ action: 'add_annotation', project: 'fan-board', annotation: { category: 'point', shape: { kind: 'point', x: 200, y: 60 }, title: '目标 B' } })
const fanC = await run({ action: 'add_annotation', project: 'fan-board', annotation: { category: 'point', shape: { kind: 'point', x: 130, y: 200 }, title: '目标 C' } })
check('fan-out annotations created', fanA.ok && fanB.ok && fanC.ok)
const fanL1 = await run({ action: 'add_link', project: 'fan-board', from: fanA.annotation.id, to: fanB.annotation.id, label: '指向 B', description: 'f1' })
const fanL2 = await run({ action: 'add_link', project: 'fan-board', from: fanA.annotation.id, to: fanC.annotation.id, label: '指向 C', description: 'f2' })
const fanL3 = await run({ action: 'add_link', project: 'fan-board', from: fanC.annotation.id, to: fanB.annotation.id, label: 'C 到 B', description: 'f3' })
const fanL4 = await run({ action: 'add_link', project: 'fan-board', from: fanB.annotation.id, to: fanC.annotation.id, label: 'B 到 C', description: 'f4' })
check('fan-out + fan-in + cross links added', fanL1.ok && fanL2.ok && fanL3.ok && fanL4.ok)
const fanFromA = await run({ action: 'list_links', project: 'fan-board', from: fanA.annotation.id })
check('one annotation points to multiple others', fanFromA.ok && fanFromA.links.length === 2 && fanFromA.message.includes('指向 B') && fanFromA.message.includes('指向 C'), fanFromA.message.slice(0, 200))
const fanToB = await run({ action: 'list_links', project: 'fan-board', to: fanB.annotation.id })
check('multiple annotations point to one target', fanToB.ok && fanToB.links.length === 2 && fanToB.message.includes('指向 B') && fanToB.message.includes('C 到 B'), fanToB.message.slice(0, 200))
const fanGetA = await run({ action: 'get_annotation', project: 'fan-board', id: fanA.annotation.id })
check('annotation text lists both outgoing links', fanGetA.ok && fanGetA.message.includes('指向 B') && fanGetA.message.includes('指向 C'), fanGetA.message.slice(0, 300))
const fanVal = await run({ action: 'validate', project: 'fan-board' })
check('validate many-to-many links ok', fanVal.ok === true, fanVal.message.slice(0, 160))
const fanMd = await run({ action: 'export', project: 'fan-board', format: 'markdown' })
const fanMdText = fs.readFileSync(fanMd.file, 'utf8')
check('markdown lists all 4 links', fanMdText.includes('指向 B') && fanMdText.includes('指向 C') && fanMdText.includes('C 到 B') && fanMdText.includes('B 到 C'))
const fanSvg = await run({ action: 'export', project: 'fan-board', format: 'svg' })
const fanSvgText = fs.readFileSync(fanSvg.file, 'utf8')
check('svg draws all 4 link curves', (fanSvgText.match(/data-link-id=/g) ?? []).length === 4)
const fanDel = await run({ action: 'delete_annotation', project: 'fan-board', id: fanA.annotation.id })
const fanAfter = store.loadBoard('fan-board')
check('deleting source keeps unrelated links', fanDel.ok && fanAfter.links.length === 2 && fanAfter.links.every(l => l.from !== fanA.annotation.id), JSON.stringify(fanAfter.links.map(l => l.label)))

// 7.75) offset note (free-text: what is being offset) — generic expression
const offNoteNorm = schema.normalizeOffset({ dx: 10, dy: 0, note: '玩家被击退的方向' })
check('normalizeOffset keeps note', offNoteNorm.ok && offNoteNorm.offset.note === '玩家被击退的方向' && schema.offsetText(offNoteNorm.offset).includes('玩家被击退的方向'))
const offNoteTrim = schema.normalizeOffset({ dx: 10, dy: 0, note: '  镜头推进  ' })
check('offset note is trimmed', offNoteTrim.ok && offNoteTrim.offset.note === '镜头推进')
const offNoteEmpty = schema.normalizeOffset({ dx: 10, dy: 0, note: '   ' })
check('empty offset note is omitted', offNoteEmpty.ok && offNoteEmpty.offset.note === undefined)
const nbCreate = await run({ action: 'create_project', project: 'note-board', title: '偏移注释板', extension: 'generic', width: 320, height: 240 })
const nbA = await run({ action: 'add_annotation', project: 'note-board', annotation: { category: 'point', shape: { kind: 'point', x: 40, y: 40 }, title: '撞击点', description: '玩家被撞飞', offset: { dx: 32, dy: -16, note: '玩家被击退的方向' } } })
check('annotation offset note stored', nbCreate.ok && nbA.ok && nbA.annotation.offset.note === '玩家被击退的方向' && nbA.annotation.offset.dx === 32, JSON.stringify(nbA.errors ?? nbA.annotation.offset))
const nbGet = await run({ action: 'get_annotation', project: 'note-board', id: nbA.annotation.id })
check('annotation text includes offset note', nbGet.ok && nbGet.message.includes('玩家被击退的方向') && nbGet.message.includes('向右上移动'), nbGet.message.slice(0, 240))
const nbVal1 = await run({ action: 'validate', project: 'note-board' })
check('offset with note validates without offset warning', nbVal1.ok === true && !nbVal1.warnings.some(w => w.includes('缺少 note')), JSON.stringify(nbVal1.warnings))
const nbB = await run({ action: 'add_annotation', project: 'note-board', annotation: { category: 'point', shape: { kind: 'point', x: 120, y: 80 }, title: '未写说明的偏移', offset: { dx: 16, dy: 0 } } })
const nbVal2 = await run({ action: 'validate', project: 'note-board' })
check('validate reminds offset without note', nbB.ok && nbVal2.ok === true && nbVal2.warnings.some(w => w.includes('偏移指示缺少 note')), JSON.stringify(nbVal2.warnings))
const nbMd = await run({ action: 'export', project: 'note-board', format: 'markdown' })
const nbMdText = fs.readFileSync(nbMd.file, 'utf8')
check('markdown shows offset note', nbMdText.includes('玩家被击退的方向'))
const nbSvg = await run({ action: 'export', project: 'note-board', format: 'svg' })
const nbSvgText = fs.readFileSync(nbSvg.file, 'utf8')
check('svg shows offset note + title', nbSvgText.includes('玩家被击退的方向') && nbSvgText.includes('<title>') && nbSvgText.includes('玩家被击退'))
const nbUpd = await run({ action: 'update_annotation', project: 'note-board', id: nbA.annotation.id, patch: { offset: { distance: 40, angle: 90, note: '镜头推进方向' } } })
check('update offset replaces note + geometry', nbUpd.ok && nbUpd.annotation.offset.note === '镜头推进方向' && nbUpd.annotation.offset.dy === 40 && nbUpd.annotation.offset.dx === 0, JSON.stringify(nbUpd.errors ?? nbUpd.annotation.offset))
const nbBoard = store.loadBoard('note-board')
const nbSave = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'note-board', board: nbBoard, baseRevision: nbBoard.meta.revision })
check('route save preserves offset note', nbSave.status === 200 && nbSave.json.board.annotations.find(a => a.id === nbA.annotation.id)?.offset.note === '镜头推进方向')

// 7.76) sub-region annotations (parentId): hierarchical annotation inside an area, nested editors / timeline / offsets / links
const subCreate = await run({ action: 'create_project', project: 'sub-board', title: '子区域标注板', extension: 'generic', width: 600, height: 400 })
check('create sub-region board', subCreate.ok)
const subParent = await run({ action: 'add_annotation', project: 'sub-board', annotation: { category: 'region', shape: { kind: 'rect', x: 50, y: 50, w: 300, h: 200 }, title: '大区域 A', description: '可以进入内部详细标注的区域' } })
const subChild = await run({ action: 'add_annotation', project: 'sub-board', annotation: { category: 'point', shape: { kind: 'point', x: 120, y: 120 }, title: '子点 1', parentId: subParent.annotation.id, offset: { dx: 10, dy: 0, note: '子点位移' } } })
const subChildRegion = await run({ action: 'add_annotation', project: 'sub-board', annotation: { category: 'region', shape: { kind: 'rect', x: 180, y: 90, w: 100, h: 80 }, title: '子区域 B', parentId: subParent.annotation.id } })
const subGrand = await run({ action: 'add_annotation', project: 'sub-board', annotation: { category: 'point', shape: { kind: 'point', x: 220, y: 130 }, title: '孙点 C', parentId: subChildRegion.annotation.id } })
check('add nested sub-region annotations', subParent.ok && subChild.ok && subChildRegion.ok && subGrand.ok && subChild.annotation.parentId === subParent.annotation.id && subGrand.annotation.parentId === subChildRegion.annotation.id, JSON.stringify([subChild.errors, subChildRegion.errors, subGrand.errors]))
const subGet = await run({ action: 'get_annotation', project: 'sub-board', id: subChild.annotation.id })
check('annotation text shows parent region', subGet.ok && subGet.message.includes('所属父区域') && subGet.message.includes('大区域 A'), subGet.message.slice(0, 240))
const subGetParent = await run({ action: 'get_annotation', project: 'sub-board', id: subParent.annotation.id })
check('parent annotation text lists children', subGetParent.ok && subGetParent.message.includes('子标注: 2 条') && subGetParent.message.includes('子点 1'), subGetParent.message.slice(0, 320))
const subSum = await run({ action: 'summary', project: 'sub-board' })
check('summary includes sub-region hierarchy', subSum.ok && subSum.message.includes('区域层级（子区域标注）') && subSum.message.includes('大区域 A') && subSum.message.includes('子区域 B') && subSum.message.includes('孙点 C'), subSum.message.slice(0, 360))
const subVal = await run({ action: 'validate', project: 'sub-board' })
check('sub-region board validates', subVal.ok === true && subVal.warnings.length === 0, subVal.message.slice(0, 200))
// invalid parents
const subBadPointParent = await run({ action: 'add_annotation', project: 'sub-board', annotation: { category: 'point', shape: { kind: 'point', x: 100, y: 100 }, title: '坏父级', parentId: subChild.annotation.id } })
check('parentId must be an area shape', subBadPointParent.ok === false && subBadPointParent.message.includes('只能指向矩形/椭圆/多边形区域形状'), subBadPointParent.message.slice(0, 140))
const subBadMissing = await run({ action: 'add_annotation', project: 'sub-board', annotation: { category: 'point', shape: { kind: 'point', x: 100, y: 100 }, title: '缺父级', parentId: 'nope-id' } })
check('parentId must exist', subBadMissing.ok === false && subBadMissing.message.includes('父区域不存在'), subBadMissing.message.slice(0, 140))
const subBadSelf = await run({ action: 'update_annotation', project: 'sub-board', id: subParent.annotation.id, patch: { parentId: subParent.annotation.id } })
check('parentId cannot point to itself', subBadSelf.ok === false && subBadSelf.message.includes('不能指向标注自身'), subBadSelf.message.slice(0, 140))
const subBadCycle = await run({ action: 'update_annotation', project: 'sub-board', id: subParent.annotation.id, patch: { parentId: subChildRegion.annotation.id } })
check('parentId cycle rejected', subBadCycle.ok === false && subBadCycle.message.includes('循环引用'), subBadCycle.message.slice(0, 140))
// child outside parent -> warning (not error)
const subOutside = await run({ action: 'add_annotation', project: 'sub-board', annotation: { category: 'point', shape: { kind: 'point', x: 520, y: 360 }, title: '区域外的子点', parentId: subParent.annotation.id } })
const subValOut = await run({ action: 'validate', project: 'sub-board' })
check('validate warns child anchor outside parent', subOutside.ok && subValOut.ok === true && subValOut.warnings.some(w => w.includes('子标注锚点不在父区域')), JSON.stringify(subValOut.warnings).slice(0, 200))
// moving a parent region (pure translation) carries descendants; resizing does not
const subBeforeMove = store.loadBoard('sub-board')
const childBefore = subBeforeMove.annotations.find(a => a.id === subChild.annotation.id)
const grandBefore = subBeforeMove.annotations.find(a => a.id === subGrand.annotation.id)
const parentBefore = subBeforeMove.annotations.find(a => a.id === subParent.annotation.id)
const subMove = await run({ action: 'update_annotation', project: 'sub-board', id: subParent.annotation.id, patch: { shape: { kind: 'rect', x: 70, y: 60, w: 300, h: 200 } } })
const afterMove = store.loadBoard('sub-board')
const childAfter = afterMove.annotations.find(a => a.id === subChild.annotation.id)
const grandAfter = afterMove.annotations.find(a => a.id === subGrand.annotation.id)
check('moving parent translates children + grandchildren', subMove.ok && childAfter.shape.x === childBefore.shape.x + 20 && childAfter.shape.y === childBefore.shape.y + 10 && grandAfter.shape.x === grandBefore.shape.x + 20 && grandAfter.shape.y === grandBefore.shape.y + 10 && afterMove.annotations.find(a => a.id === subParent.annotation.id).shape.x === parentBefore.shape.x + 20, JSON.stringify({ childAfter: childAfter.shape, grandAfter: grandAfter.shape }))
const subResize = await run({ action: 'update_annotation', project: 'sub-board', id: subParent.annotation.id, patch: { shape: { kind: 'rect', x: 70, y: 60, w: 320, h: 200 } } })
const afterResize = store.loadBoard('sub-board')
check('resizing parent leaves children in place', subResize.ok && afterResize.annotations.find(a => a.id === subChild.annotation.id).shape.x === childAfter.shape.x && afterResize.annotations.find(a => a.id === subGrand.annotation.id).shape.y === grandAfter.shape.y)
// markdown + svg include hierarchy
const subMd = await run({ action: 'export', project: 'sub-board', format: 'markdown' })
const subMdText = fs.readFileSync(subMd.file, 'utf8')
check('markdown shows hierarchy + parent/child lines', subMdText.includes('## 区域层级（子区域标注）') && subMdText.includes('所属父区域') && subMdText.includes('子标注') && subMdText.includes('孙点 C'))
const subSvg = await run({ action: 'export', project: 'sub-board', format: 'svg' })
const subSvgText = fs.readFileSync(subSvg.file, 'utf8')
check('svg includes child annotations', subSvgText.includes('子点 1') && subSvgText.includes('孙点 C'))
// route save preserves parentId + rejects invalid parent
const subDisk = store.loadBoard('sub-board')
const rSubSave = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'sub-board', board: subDisk, baseRevision: subDisk.meta.revision })
check('route save preserves parentId', rSubSave.status === 200 && rSubSave.json.board.annotations.find(a => a.id === subChild.annotation.id).parentId === subParent.annotation.id)
const badParentBoard = JSON.parse(JSON.stringify(subDisk))
badParentBoard.annotations.find(a => a.id === subChild.annotation.id).parentId = 'missing-parent'
const rSubBad = await callRoute('/dsh-plane-annot/board/save', 'POST', { project: 'sub-board', board: badParentBoard, baseRevision: rSubSave.json.revision })
check('route save rejects invalid parentId', rSubBad.status === 400 && rSubBad.json.errors.join(';').includes('父区域不存在'), JSON.stringify(rSubBad.json).slice(0, 180))
// deleting a parent cascades descendants + their links
const subLink = await run({ action: 'add_link', project: 'sub-board', from: subChild.annotation.id, to: subGrand.annotation.id, label: '子标注连线' })
check('link between nested annotations ok', subLink.ok)
const subDelParent = await run({ action: 'delete_annotation', project: 'sub-board', id: subParent.annotation.id })
const subAfterDel = store.loadBoard('sub-board')
check('deleting parent cascades descendants + links', subDelParent.ok && subDelParent.removedChildren === 4 && subAfterDel.annotations.length === 0 && subAfterDel.links.length === 0 && subDelParent.message.includes('级联删除 4 条子标注'), subDelParent.message + ' remaining=' + subAfterDel.annotations.length + ' links=' + subAfterDel.links.length)
// clear filtered removes orphaned descendants too
const subClearCreate = await run({ action: 'create_project', project: 'sub-clear', title: '子区域清理', extension: 'generic', width: 300, height: 200 })
const scParent = await run({ action: 'add_annotation', project: 'sub-clear', annotation: { category: 'region', shape: { kind: 'rect', x: 10, y: 10, w: 100, h: 100 }, title: '父' } })
const scChild = await run({ action: 'add_annotation', project: 'sub-clear', annotation: { category: 'point', shape: { kind: 'point', x: 40, y: 40 }, title: '子', parentId: scParent.annotation.id } })
const scClear = await run({ action: 'clear_annotations', project: 'sub-clear', category: 'region' })
const scAfter = store.loadBoard('sub-clear')
check('clear filtered removes orphaned children', subClearCreate.ok && scParent.ok && scChild.ok && scClear.ok && scClear.message.includes('已清除 2 条标注') && scAfter.annotations.length === 0, scClear.message + ' remaining=' + scAfter.annotations.length)
// raw hand-edited board with missing parent is caught by validate
const rawProj = store.createProject({ project: 'sub-raw', title: '手改父级', extension: 'generic', width: 200, height: 150 })
const rawBoard = store.loadBoard('sub-raw')
rawBoard.annotations.push({ id: 'a-raw-child', category: 'point', type: 'point', shape: { kind: 'point', x: 20, y: 20 }, title: '手改孤儿', description: '', tags: [], color: '#64b5f6', layer: 'objects', props: {}, parentId: 'no-such-parent', author: 'manual', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' })
store.saveBoard('sub-raw', rawBoard)
const rawVal = await run({ action: 'validate', project: 'sub-raw' })
check('validate catches missing parentId in hand-edited board', rawProj.ok && rawVal.ok === false && rawVal.errors.some(e => e.includes('父区域不存在')), rawVal.message.slice(0, 180))
// batch add with explicit parent + child ids in one call
const subBatchCreate = await run({ action: 'create_project', project: 'sub-batch', title: '批量父子', extension: 'generic', width: 300, height: 200 })
const subBatchAdd = await run({ action: 'add_annotations', project: 'sub-batch', annotations: [
  { id: 'zone-root', category: 'region', shape: { kind: 'rect', x: 10, y: 10, w: 200, h: 150 }, title: '批量父区域' },
  { id: 'zone-child', category: 'point', shape: { kind: 'point', x: 60, y: 60 }, title: '批量子点', parentId: 'zone-root' },
] })
check('batch add parent + child with explicit ids', subBatchCreate.ok && subBatchAdd.ok && subBatchAdd.added.length === 2 && subBatchAdd.added[0] === 'zone-root' && subBatchAdd.added[1] === 'zone-child' && store.loadBoard('sub-batch').annotations.find(a => a.id === 'zone-child')?.parentId === 'zone-root', JSON.stringify(subBatchAdd.errors ?? subBatchAdd.message).slice(0, 200))
const subBatchDup = await run({ action: 'add_annotation', project: 'sub-batch', annotation: { id: 'zone-child', category: 'point', shape: { kind: 'point', x: 70, y: 70 }, title: '重复 id' } })
check('explicit duplicate annotation id rejected', subBatchDup.ok === false && subBatchDup.message.includes('已存在'), subBatchDup.message.slice(0, 120))
// non-translation parent shape edits must NOT move descendants (polygon vertex edit, rect->ellipse)
const polyParent = await run({ action: 'add_annotation', project: 'sub-batch', annotation: { id: 'poly-p', category: 'region', shape: { kind: 'polygon', points: [[0, 0], [100, 0], [50, 100]] }, title: '多边形父区域' } })
const polyChild = await run({ action: 'add_annotation', project: 'sub-batch', annotation: { id: 'poly-child', category: 'point', shape: { kind: 'point', x: 50, y: 40 }, title: '多边形子点', parentId: 'poly-p' } })
const polyEdit = await run({ action: 'update_annotation', project: 'sub-batch', id: 'poly-p', patch: { shape: { kind: 'polygon', points: [[150, 0], [100, 0], [50, 100]] } } })
const polyAfter = store.loadBoard('sub-batch').annotations.find(a => a.id === 'poly-child')
check('polygon vertex edit does not translate children', polyParent.ok && polyChild.ok && polyEdit.ok && polyAfter.shape.x === 50 && polyAfter.shape.y === 40, JSON.stringify(polyAfter?.shape))
const kindParent = await run({ action: 'add_annotation', project: 'sub-batch', annotation: { id: 'kind-p', category: 'region', shape: { kind: 'rect', x: 0, y: 0, w: 100, h: 80 }, title: '形状切换父区域' } })
const kindChild = await run({ action: 'add_annotation', project: 'sub-batch', annotation: { id: 'kind-child', category: 'point', shape: { kind: 'point', x: 40, y: 30 }, title: '形状切换子点', parentId: 'kind-p' } })
const kindEdit = await run({ action: 'update_annotation', project: 'sub-batch', id: 'kind-p', patch: { shape: { kind: 'ellipse', cx: 50, cy: 40, rx: 50, ry: 40 } } })
const kindAfter = store.loadBoard('sub-batch').annotations.find(a => a.id === 'kind-child')
check('rect->ellipse same bbox does not translate children', kindParent.ok && kindChild.ok && kindEdit.ok && kindAfter.shape.x === 40 && kindAfter.shape.y === 30, JSON.stringify(kindAfter?.shape))
// bundle roundtrip keeps parentId hierarchy
const subBundleProj = await run({ action: 'create_project', project: 'sub-bundle', title: '子区域打包', extension: 'generic', width: 300, height: 200 })
const sbP = await run({ action: 'add_annotation', project: 'sub-bundle', annotation: { category: 'region', shape: { kind: 'rect', x: 10, y: 10, w: 150, h: 120 }, title: '父区域' } })
const sbC = await run({ action: 'add_annotation', project: 'sub-bundle', annotation: { category: 'point', shape: { kind: 'point', x: 50, y: 50 }, title: '子标注', parentId: sbP.annotation.id } })
const sbBundle = await run({ action: 'export_bundle', project: 'sub-bundle' })
const sbImport = await run({ action: 'import_bundle', project: 'sub-bundle-imported', path: sbBundle.file })
const sbImportedBoard = sbImport.ok ? store.loadBoard('sub-bundle-imported') : null
check('bundle import preserves parentId hierarchy', subBundleProj.ok && sbP.ok && sbC.ok && sbImport.ok && sbImportedBoard.annotations.find(a => a.title === '子标注')?.parentId === sbImportedBoard.annotations.find(a => a.title === '父区域')?.id, JSON.stringify(sbImport.errors ?? ''))
const sbGuide = zipLib.readZip(fs.readFileSync(sbBundle.file)).find(e => e.name.endsWith('AGENT_GUIDE.md')).data.toString('utf8')
check('bundle guide documents parentId sub-regions', sbGuide.includes('parentId') && sbGuide.includes('子区域标注'))

// 7.8) zip + portable bundles (export bundle, agent-readable for non-plugin agents, import bundle)
const zipEntriesIn = [
  { name: 'folder/hello.txt', data: '你好，压缩包 '.repeat(80) },
  { name: 'folder/data.bin', data: Buffer.from([1, 2, 3, 4, 5, 250]) },
  { name: 'top.json', data: JSON.stringify({ ok: true }) },
]
const zipBuf = zipLib.createZip(zipEntriesIn)
const zipRead = zipLib.readZip(zipBuf)
check('zip roundtrip (deflate + store, utf8 names)', zipRead.length === 3 && zipRead[0].data.toString('utf8') === zipEntriesIn[0].data && zipRead[1].data.equals(zipEntriesIn[1].data) && JSON.parse(zipRead[2].data.toString('utf8')).ok === true)
let zipTraversalCaught = false
try {
  const goodZip = zipLib.createZip([{ name: 'aa/evil.txt', data: 'x' }])
  const evil = Buffer.from(goodZip)
  const from = Buffer.from('aa/evil.txt')
  const to = Buffer.from('../evil.txt')
  let idx = evil.indexOf(from)
  while (idx >= 0) { to.copy(evil, idx); idx = evil.indexOf(from, idx + 1) }
  zipLib.readZip(evil)
} catch (error) { zipTraversalCaught = String(error.message).includes('不安全路径') || String(error.message).includes('bad') }
check('zip path traversal rejected on read', zipTraversalCaught)

const exportBundleTool = await run({ action: 'export_bundle', project: 'test-board' })
check('tool export_bundle writes zip', exportBundleTool.ok && fs.existsSync(exportBundleTool.file) && exportBundleTool.relPath === 'exports/test-board-bundle.zip', exportBundleTool.message.slice(0, 200))
const bundleBuf = fs.readFileSync(exportBundleTool.file)
const bundleEntries = zipLib.readZip(bundleBuf)
const bundleNames = bundleEntries.map(e => e.name)
const bundlePrefix = 'test-board/'
for (const need of ['manifest.json', 'board.json', 'extensions.resolved.json', 'AGENT_GUIDE.md', 'README.md', 'summary.txt', 'images/bg2.png', 'exports/test-board.md', 'exports/test-board.svg']) {
  check('bundle contains ' + need, bundleNames.includes(bundlePrefix + need))
}
const bundleManifest = JSON.parse(bundleEntries.find(e => e.name === bundlePrefix + 'manifest.json').data.toString('utf8'))
check('bundle manifest format + stats + sha256 list', bundleManifest.format === 'plane-annot-bundle/1' && bundleManifest.board.stats.annotations === 9 && Array.isArray(bundleManifest.files) && bundleManifest.files.length >= 8 && bundleManifest.files.every(f => typeof f.sha256 === 'string' && f.sha256.length === 64))
const bundleGuide = bundleEntries.find(e => e.name === bundlePrefix + 'AGENT_GUIDE.md').data.toString('utf8')
check('AGENT_GUIDE self-contained (no plugin needed)', bundleGuide.includes('不需要安装') && bundleGuide.includes('offset') && bundleGuide.includes('time: {start, duration}') && bundleGuide.includes('links[]') && bundleGuide.includes('extensions.resolved.json') && bundleGuide.includes('校验规则'), 'len=' + bundleGuide.length)
const bundleBoardTxt = bundleEntries.find(e => e.name === bundlePrefix + 'board.json').data.toString('utf8')
check('bundle board.json is plain source of truth', JSON.parse(bundleBoardTxt).annotations.length === 9 && bundleBoardTxt.includes('测试点'))
const bundleSummary = bundleEntries.find(e => e.name === bundlePrefix + 'summary.txt').data.toString('utf8')
check('bundle summary readable + extension labels', bundleSummary.includes('测试点') && bundleSummary.includes('双向') && bundleSummary.includes('扩展定义'))
const bundleResolved = JSON.parse(bundleEntries.find(e => e.name === bundlePrefix + 'extensions.resolved.json').data.toString('utf8'))
check('resolved extension decodes props options', bundleResolved.id === 'generic' && bundleResolved.categories.some(c => c.id === 'route' && c.fields.some(f => f.key === 'direction' && f.options.some(o => o.value === 'forward' && o.label.includes('单向')))))
const bundleManifestFiles = new Map(bundleManifest.files.map(f => [f.path, f.sha256]))
const cryptoMod = await import('node:crypto')
const boardSha = cryptoMod.createHash('sha256').update(bundleEntries.find(e => e.name === bundlePrefix + 'board.json').data).digest('hex')
check('bundle manifest hashes match files', bundleManifestFiles.get('board.json') === boardSha && bundleManifestFiles.has('AGENT_GUIDE.md') && bundleManifestFiles.has('exports/test-board.md'))

const importTool = await run({ action: 'import_bundle', project: 'imported-test', path: exportBundleTool.file })
check('tool import_bundle creates project', importTool.ok && importTool.project === 'imported-test' && importTool.stats.annotations === 9 && importTool.manifest?.format === 'plane-annot-bundle/1', importTool.message.slice(0, 240))
const importedBoard = store.loadBoard('imported-test')
check('imported board keeps annotations + background image', importedBoard.annotations.length === 9 && importedBoard.canvas.background.src === 'images/bg2.png' && fs.existsSync(path.join(tmpRoot, 'imported-test', 'images', 'bg2.png')))
const importVal = await run({ action: 'validate', project: 'imported-test' })
check('imported board validates', importVal.ok === true && importVal.message.includes('校验通过'), importVal.message.slice(0, 160))
check('imported board regenerated exports', fs.existsSync(path.join(tmpRoot, 'imported-test', 'exports', 'imported-test.md')) && fs.existsSync(path.join(tmpRoot, 'imported-test', 'exports', 'imported-test.svg')))
const importAgain = await run({ action: 'import_bundle', path: exportBundleTool.file })
check('import without project auto-suffixes existing id', importAgain.ok && importAgain.project === 'test-board-imported', String(importAgain.project))
const importDup = await run({ action: 'import_bundle', project: 'imported-test', path: exportBundleTool.file })
check('import explicit existing project rejected without overwrite', importDup.ok === false && importDup.message.includes('项目已存在'), importDup.message.slice(0, 120))
const importOverwrite = await run({ action: 'import_bundle', project: 'imported-test', overwrite: true, path: exportBundleTool.file })
check('import overwrite replaces project', importOverwrite.ok && importOverwrite.project === 'imported-test')
const importGarbage = await run({ action: 'import_bundle', path: path.join(tmpRoot, 'nope.zip') })
check('import missing file rejected', importGarbage.ok === false && importGarbage.message.includes('压缩包不存在'))
fs.writeFileSync(path.join(tmpRoot, 'not-a-board.zip'), zipLib.createZip([{ name: 'readme.txt', data: 'no board here' }]))
const importNoBoard = await run({ action: 'import_bundle', path: path.join(tmpRoot, 'not-a-board.zip') })
check('import zip without board.json rejected', importNoBoard.ok === false && importNoBoard.message.includes('board.json'), importNoBoard.message.slice(0, 120))
// tampered manifest checksum rejected
const tamperedZip = zipLib.createZip([
  { name: 'p1/manifest.json', data: JSON.stringify({ format: 'plane-annot-bundle/1', files: [{ path: 'board.json', sha256: '0'.repeat(64) }] }) },
  { name: 'p1/board.json', data: JSON.stringify({ id: 'x', annotations: [] }) },
])
const tampered = bundleLib.importBundleBuffer(store, tamperedZip, {})
check('bundle import verifies sha256', tampered.ok === false && tampered.errors.join(';').includes('校验失败'), JSON.stringify(tampered.errors))

// custom extension portability: exported bundle carries standalone extension definition so import works on a machine without it
store.addExtension({
  id: 'my-ext', name: '自定义扩展', description: 'test', extends: 'generic',
  categories: [{ id: 'mycat', name: '自定义类别', color: '#ffaa00', glyph: '★', defaultShape: 'point', fields: [{ key: 'tagline', label: '短句', type: 'text', default: 'hi' }] }],
}, { project: null })
const cuCreate = store.createProject({ project: 'custom-ext-board', title: '自定义扩展板', extension: 'my-ext', width: 300, height: 200 })
const cuAnn = cuCreate.ok ? store.addAnnotation('custom-ext-board', { category: 'mycat', shape: { kind: 'point', x: 30, y: 40 }, title: '自定义点', props: { tagline: 'hello' } }) : { ok: false }
check('custom-extension board created', cuCreate.ok && cuAnn.ok)
const cuExport = bundleLib.exportBundleBuffer(store, 'custom-ext-board')
const cuNames = zipLib.readZip(cuExport.buffer).map(e => e.name)
check('bundle includes portable custom extension', cuExport.ok && cuNames.some(n => n.endsWith('extensions/my-ext.json')) && !cuNames.some(n => n.includes('bundle-my-ext')), cuNames.join(','))
const otherRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'plane-annot-import-'))
const otherStore = new PlaneAnnotStore({ rootDir: otherRoot })
const cuImport = bundleLib.importBundleBuffer(otherStore, cuExport.buffer, { project: 'portable' })
const cuBoard = cuImport.ok ? otherStore.loadBoard('portable') : null
const cuExt = cuImport.ok ? otherStore.extensionForBoard('portable', cuBoard) : { ok: false }
check('import on fresh root resolves custom extension + category', cuImport.ok && cuExt.ok && cuExt.merged.categoriesById.mycat !== undefined && cuBoard.annotations[0].props.tagline === 'hello', JSON.stringify(cuImport.errors ?? cuImport.project))
fs.rmSync(otherRoot, { recursive: true, force: true })

// bundle routes: GET zip download & POST base64 import
const rBundleGet = await callRoute('/dsh-plane-annot/bundle/export', 'GET', null, 'project=test-board')
check('route bundle export returns zip', rBundleGet.status === 200 && rBundleGet.headers['content-type'] === 'application/zip' && typeof rBundleGet.headers['content-disposition'] === 'string' && rBundleGet.headers['content-disposition'].includes('bundle.zip') && zipLib.readZip(rBundleGet.raw).some(e => e.name === 'test-board/board.json'), JSON.stringify(rBundleGet.headers))
const rBundleImport = await callRoute('/dsh-plane-annot/bundle/import', 'POST', { filename: 'test-board-bundle.zip', dataBase64: rBundleGet.raw.toString('base64'), project: 'route-imported' })
check('route bundle import from base64', rBundleImport.status === 200 && rBundleImport.json.ok && rBundleImport.json.project === 'route-imported' && rBundleImport.json.board.annotations.length === 9, JSON.stringify(rBundleImport.json).slice(0, 180))
const rBundleBad = await callRoute('/dsh-plane-annot/bundle/import', 'POST', { dataBase64: Buffer.from('not a zip').toString('base64') })
check('route bundle import rejects bad zip', rBundleBad.status === 400 && rBundleBad.json.ok === false && String(rBundleBad.json.error).length > 0, JSON.stringify(rBundleBad.json).slice(0, 160))
const rBundleMissing = await callRoute('/dsh-plane-annot/bundle/export', 'GET', null, 'project=nope')
check('route bundle export unknown project 404', rBundleMissing.status === 404)

// 8) delete + clear
const del = await run({ action: 'delete_annotation', project: 'test-board', id: addTool.annotation.id })
check('tool delete_annotation', del.ok)
const clearNoConfirm = await run({ action: 'clear_annotations', project: 'food-map' })
check('clear needs confirm', clearNoConfirm.ok === false)
const clearFiltered = await run({ action: 'clear_annotations', project: 'test-board', category: 'point' })
check('clear filtered', clearFiltered.ok && clearFiltered.message.includes('剩余 6 条'), clearFiltered.message)
const clearAll = await run({ action: 'clear_annotations', project: 'food-map', confirm: true })
check('clear all with confirm', clearAll.ok && store.loadBoard('food-map').annotations.length === 0)

fs.rmSync(tmpRoot, { recursive: true, force: true })
console.log(`\n==== ${pass} passed, ${fail} failed ====`)
process.exit(fail === 0 ? 0 : 1)
