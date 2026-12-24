/**
 * dsh-plane-annot storage: projects live as ordinary folders under rootDir so
 * both the user and the AI can read/version them directly:
 *
 *   <rootDir>/<project>/board.json          board + annotations (source of truth, AI-readable)
 *   <rootDir>/<project>/images/...          background images
 *   <rootDir>/<project>/exports/...         exported SVG / Markdown / JSON
 *   <rootDir>/<project>/extensions/*.json   project-local extensions
 *   <rootDir>/extensions/*.json             shared user extensions
 *
 * The base template (generic's 8 fixed categories) is built into the plugin;
 * extension templates live in <rootDir>/extensions/ (shared library) or in a
 * project's extensions/ folder (instance snapshot / project-local template).
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { BASE_TEMPLATE, BASE_EXTENSION_ID } from './base-template.js'
import {
  normalizeExtension,
  resolveExtension,
  mergeExtensions,
  standaloneExtensionDef,
  normalizeBoard,
  defaultBoard,
  normalizeAnnotationInput,
  normalizeLink,
  isAreaShape,
  translateShape,
  shapeTranslation,
  descendantIds,
  makeAnnotationId,
  makeLinkId,
  exportMarkdown,
  exportSvg,
  boardSummary,
  nowIso,
  SCHEMA,
} from './schema.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))

const BASE_EXTENSION = (() => {
  const n = normalizeExtension(BASE_TEMPLATE, 'base')
  if (!n.ok) throw new Error(`基础模板定义无效：${n.errors.join('；')}`)
  const ext = n.extension
  ext.base = true
  return ext
})()

export function packageRoot() {
  return path.resolve(HERE, '..')
}

export function resolveRootDir(config = {}) {
  const raw = typeof config?.rootDir === 'string' && config.rootDir.trim() !== '' ? config.rootDir.trim() : ''
  if (raw !== '') return path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw)
  return path.join(os.homedir(), '.dsh', 'plane-annot')
}

const PROJECT_ID_RE = /^[A-Za-z0-9_\u4e00-\u9fa5][A-Za-z0-9_.\-\u4e00-\u9fa5]{0,63}$/

function isValidAnnotationId(id) {
  return /^[A-Za-z0-9\u4e00-\u9fa5][A-Za-z0-9\u4e00-\u9fa5._-]{0,63}$/.test(String(id ?? ''))
}

export function isValidProjectId(id) {
  return typeof id === 'string' && PROJECT_ID_RE.test(id) && id !== '.' && id !== '..'
}

function atomicWrite(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
  fs.writeFileSync(tmp, text, 'utf8')
  fs.renameSync(tmp, file)
}

function base64ToBuffer(data) {
  const s = typeof data === 'string' ? data : ''
  const comma = s.indexOf(',')
  const body = comma >= 0 && s.slice(0, comma).includes('base64') ? s.slice(comma + 1) : s
  return Buffer.from(body, 'base64')
}

/** Best-effort image dimensions from PNG / JPEG / GIF / WebP bytes. Returns {width,height} or null. */
export function readImageSize(buf) {
  try {
    if (!Buffer.isBuffer(buf) || buf.length < 12) return null
    // PNG
    if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), type: 'png' }
    }
    // GIF
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf.length >= 10) {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), type: 'gif' }
    }
    // JPEG
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) { i += 1; continue }
        const marker = buf[i + 1]
        if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue }
        const len = buf.readUInt16BE(i + 2)
        if (len < 2) break
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5), type: 'jpeg' }
        }
        i += 2 + len
      }
      return null
    }
    // WebP
    if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
      const form = buf.toString('ascii', 12, 16)
      if (form === 'VP8X') {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16))
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))
        return { width: w, height: h, type: 'webp' }
      }
      if (form === 'VP8 ' && buf.length >= 30) {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, type: 'webp' }
      }
      if (form === 'VP8L' && buf.length >= 25) {
        const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24]
        const w = 1 + (((b1 & 0x3f) << 8) | b0)
        const h = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6))
        return { width: w, height: h, type: 'webp' }
      }
      return null
    }
  } catch { /* ignore */ }
  return null
}

export class PlaneAnnotStore {
  constructor({ rootDir, builtinExtDir = null, logger = console } = {}) {
    this.rootDir = rootDir
    this.builtinExtDir = builtinExtDir ?? '' // legacy parameter; templates are user data now
    this.logger = logger
    this.extCache = new Map()
  }

  ensureRoot() {
    fs.mkdirSync(this.rootDir, { recursive: true })
  }

  projectDir(project) {
    if (!isValidProjectId(project)) {
      const err = new Error(`项目 id 不合法：${String(project)}（只允许字母数字、中文、_ - .，不能含路径分隔符）`)
      err.code = 'bad-project'
      throw err
    }
    return path.join(this.rootDir, project)
  }

  hasProject(project) {
    try {
      return fs.existsSync(path.join(this.projectDir(project), 'board.json'))
    } catch {
      return false
    }
  }

  /** Resolve a file inside a project, rejecting traversal. */
  filePath(project, relPath) {
    const dir = this.projectDir(project)
    const clean = String(relPath ?? '').replace(/\\/g, '/').replace(/^\/+/, '')
    const full = path.resolve(dir, clean)
    const rootResolved = path.resolve(dir)
    if (full !== rootResolved && !full.startsWith(rootResolved + path.sep)) {
      const err = new Error('路径越界')
      err.code = 'bad-path'
      throw err
    }
    return full
  }

  listProjects() {
    this.ensureRoot()
    const out = []
    let entries = []
    try {
      entries = fs.readdirSync(this.rootDir, { withFileTypes: true })
    } catch { /* ignore */ }
    // project folders directly under rootDir; legacy rootDir/projects/* also supported
    const candidates = []
    for (const ent of entries) {
      if (ent.isDirectory() && ent.name !== 'extensions' && ent.name !== 'exports' && !ent.name.startsWith('.')) {
        candidates.push(path.join(this.rootDir, ent.name))
      }
    }
    const legacy = path.join(this.rootDir, 'projects')
    if (fs.existsSync(legacy) && fs.statSync(legacy).isDirectory()) {
      for (const ent of fs.readdirSync(legacy, { withFileTypes: true })) {
        if (ent.isDirectory()) candidates.push(path.join(legacy, ent.name))
      }
    }
    for (const dir of candidates) {
      const bf = path.join(dir, 'board.json')
      if (!fs.existsSync(bf)) continue
      try {
        const board = normalizeBoard(JSON.parse(fs.readFileSync(bf, 'utf8')), path.basename(dir))
        out.push({
          id: board.id || path.basename(dir),
          folder: path.basename(dir),
          title: board.title,
          description: board.description,
          annotationCount: board.annotations.length,
          canvas: { width: board.canvas.width, height: board.canvas.height },
          extension: board.extension,
          hasBackground: board.canvas.background.type === 'image' && board.canvas.background.src !== '',
          updatedAt: board.meta?.updatedAt ?? '',
        })
      } catch { /* skip broken */ }
    }
    out.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    return out
  }

  loadBoard(project) {
    const dir = this.projectDir(project)
    const bf = path.join(dir, 'board.json')
    if (!fs.existsSync(bf)) {
      const err = new Error(`项目不存在：${project}`)
      err.code = 'no-project'
      throw err
    }
    const board = normalizeBoard(JSON.parse(fs.readFileSync(bf, 'utf8')), path.basename(dir))
    if (board.id === 'untitled') board.id = path.basename(dir)
    return board
  }

  saveBoard(project, rawBoard, { touch = true } = {}) {
    const dir = this.projectDir(project)
    fs.mkdirSync(dir, { recursive: true })
    const board = normalizeBoard(rawBoard, path.basename(dir))
    board.id = path.basename(dir)
    board.schema = SCHEMA
    // keep annotations as sent (they were validated on the tools side; UI saves the whole board)
    board.annotations = Array.isArray(rawBoard?.annotations) ? rawBoard.annotations : []
    if (touch) {
      board.meta = { ...board.meta, updatedAt: nowIso(), revision: (board.meta?.revision ?? 0) + 1 }
    }
    atomicWrite(path.join(dir, 'board.json'), `${JSON.stringify(board, null, 2)}\n`)
    return board
  }

  createProject({ project, title = '', description = '', width, height, extension = 'generic', image = null, grid = null } = {}) {
    if (!isValidProjectId(project)) {
      return { ok: false, error: `项目 id 不合法：${String(project)}（只允许字母数字、中文、_ - .，不能含路径分隔符）` }
    }
    const dir = this.projectDir(project)
    if (fs.existsSync(path.join(dir, 'board.json'))) {
      return { ok: false, error: `项目已存在：${project}` }
    }
    const templateId = typeof extension === 'string' && extension.trim() !== '' ? extension.trim() : BASE_EXTENSION_ID
    const resolvedTemplate = this.resolveExtensionFor(null, templateId)
    if (!resolvedTemplate.ok) {
      return { ok: false, error: `扩展模板不可用：${resolvedTemplate.errors.join('；')}` }
    }
    this.ensureRoot()
    fs.mkdirSync(path.join(dir, 'images'), { recursive: true })
    fs.mkdirSync(path.join(dir, 'exports'), { recursive: true })
    fs.mkdirSync(path.join(dir, 'extensions'), { recursive: true })
    const board = defaultBoard({ id: project, title: title || project, description, width: width ?? 1280, height: height ?? 720, extension: templateId })
    if (grid) board.grid = grid
    fs.writeFileSync(path.join(dir, 'board.json'), `${JSON.stringify(board, null, 2)}\n`, 'utf8')
    // snapshot the selected template into this new blank instance
    const snapshot = this.ensureTemplateSnapshot(project, templateId)
    if (!snapshot.ok) return { ok: false, error: `项目已创建，但模板快照失败：${(snapshot.errors ?? []).join('；')}` }
    if (image !== null && image !== undefined && image !== '') {
      const r = this.setBackgroundFromPath(project, image, { fitCanvas: width === undefined && height === undefined })
      if (!r.ok) return { ok: false, error: `项目已创建，但背景图设置失败：${r.error}` }
    }
    return { ok: true, board: this.loadBoard(project), dir }
  }

  // ── background image ──
  setBackgroundFromPath(project, imagePath, { fitCanvas = true, opacity = null, visible = true } = {}) {
    try {
      const board = this.loadBoard(project)
      const abs = path.isAbsolute(imagePath) ? imagePath : path.resolve(process.cwd(), imagePath)
      if (!fs.existsSync(abs)) return { ok: false, error: `找不到图片文件：${imagePath}` }
      const buf = fs.readFileSync(abs)
      const base = path.basename(abs)
      return this._applyBackground(project, board, base, buf, { fitCanvas, opacity, visible })
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  }

  setBackgroundFromBase64(project, filename, dataUrl, { fitCanvas = true, opacity = null, visible = true } = {}) {
    try {
      const board = this.loadBoard(project)
      const buf = base64ToBuffer(dataUrl)
      if (buf.length === 0) return { ok: false, error: '图片数据为空' }
      return this._applyBackground(project, board, filename || 'background.png', buf, { fitCanvas, opacity, visible })
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  }

  _applyBackground(project, board, filename, buf, { fitCanvas, opacity, visible }) {
    const safeBase = String(filename).replace(/[\\/]/g, '_').replace(/[^A-Za-z0-9_.\-\u4e00-\u9fa5]/g, '_').replace(/^\.+/, '') || 'background.png'
    const imagesDir = this.projectDir(project) + path.sep + 'images'
    fs.mkdirSync(imagesDir, { recursive: true })
    const dest = path.join(imagesDir, safeBase)
    fs.writeFileSync(dest, buf)
    const size = readImageSize(buf)
    board.canvas.background = {
      type: 'image',
      src: `images/${safeBase}`,
      opacity: opacity === null ? (board.canvas.background?.opacity ?? 1) : Math.min(1, Math.max(0, Number(opacity))),
      visible: visible !== false,
    }
    if (fitCanvas && size !== null) {
      board.canvas.width = size.width
      board.canvas.height = size.height
    }
    const saved = this.saveBoard(project, board)
    return { ok: true, board: saved, image: { src: `images/${safeBase}`, width: size?.width ?? null, height: size?.height ?? null } }
  }

  // ── extensions ──
  _readExtDir(dir, outputById) {
    if (!dir || !fs.existsSync(dir)) return
    let names = []
    try {
      names = fs.readdirSync(dir).filter(n => n.toLowerCase().endsWith('.json')).sort()
    } catch { return }
    for (const name of names) {
      try {
        const raw = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
        const n = normalizeExtension(raw, `${dir}${path.sep}${name}`)
        if (!n.ok) {
          this.logger?.warn?.(`plane-annot: 跳过无效扩展 ${name}：${n.errors.join('；')}`)
          continue
        }
        outputById.set(n.extension.id, n.extension)
      } catch (error) {
        this.logger?.warn?.(`plane-annot: 读取扩展失败 ${name}：${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  /**
   * All known templates: fixed base template (`generic`) + user templates
   * (rootDir/extensions → project/extensions, later sources override earlier by id).
   * The base template is always present and cannot be overridden or removed.
   */
  extensionMap(project = null) {
    const templates = new Map()
    if (this.builtinExtDir !== '') this._readExtDir(this.builtinExtDir, templates)
    this._readExtDir(path.join(this.rootDir, 'extensions'), templates)
    if (project && isValidProjectId(project)) {
      const dir = path.join(this.rootDir, project)
      if (fs.existsSync(path.join(dir, 'board.json'))) this._readExtDir(path.join(dir, 'extensions'), templates)
    }
    templates.delete(BASE_EXTENSION_ID) // reserved: the base template cannot be replaced
    const map = new Map()
    map.set(BASE_EXTENSION_ID, BASE_EXTENSION)
    for (const [id, ext] of templates) map.set(id, ext)
    return map
  }

  listExtensions(project = null) {
    const map = this.extensionMap(project)
    const list = []
    for (const ext of map.values()) {
      const isBase = ext.id === BASE_EXTENSION_ID
      list.push({
        id: ext.id,
        name: ext.name,
        description: ext.description,
        extends: ext.extends,
        base: isBase,
        source: isBase ? 'base' : 'template',
        categoryCount: ext.categories.length,
      })
    }
    const order = { base: 0, template: 1 }
    list.sort((a, b) => (order[a.source] - order[b.source]) || a.id.localeCompare(b.id))
    return list
  }

  resolveExtensionFor(project, extensionId) {
    const map = this.extensionMap(project)
    return resolveExtension(map, extensionId)
  }

  /** For a board: merged extension + available extension list. */
  extensionForBoard(project, board) {
    const r = this.resolveExtensionFor(project, board.extension)
    const merged = r.merged
    if (board.grid) merged.grid = { ...merged.grid, ...board.grid }
    return { ok: r.ok, errors: r.errors, merged, available: this.listExtensions(project) }
  }

  addExtension(raw, { project = null } = {}) {
    const n = normalizeExtension(raw, 'user')
    if (!n.ok) return { ok: false, errors: n.errors }
    const id = n.extension.id
    if (id === BASE_EXTENSION_ID) return { ok: false, errors: ['generic 是固定的基础模板（8 个基础类别），不能覆盖或删除；请用其他 id 创建扩展模板'] }
    let dir
    if (project !== null) {
      try {
        dir = path.join(this.projectDir(project), 'extensions')
      } catch (error) {
        return { ok: false, errors: [error instanceof Error ? error.message : String(error)] }
      }
    } else {
      dir = path.join(this.rootDir, 'extensions')
    }
    fs.mkdirSync(dir, { recursive: true })
    const rawClean = { ...raw, id }
    atomicWrite(path.join(dir, `${id}.json`), `${JSON.stringify(rawClean, null, 2)}\n`)
    return { ok: true, id, file: path.join(dir, `${id}.json`), scope: project === null ? 'global' : `project:${project}` }
  }

  /**
   * Template vs instance separation: snapshot the resolved template definition into
   * the project's extensions/ folder, so later edits or deletion of the template in
   * the template library never change/break an existing instance.
   */
  _snapshotTemplate(project, extensionId) {
    const id = typeof extensionId === 'string' ? extensionId.trim() : ''
    if (id === '' || id === BASE_EXTENSION_ID) return { ok: true, skipped: true }
    const resolved = this.resolveExtensionFor(project, id)
    if (!resolved.ok) return { ok: false, errors: resolved.errors }
    const dir = path.join(this.projectDir(project), 'extensions')
    fs.mkdirSync(dir, { recursive: true })
    const def = standaloneExtensionDef(resolved.merged)
    def.id = id
    const file = path.join(dir, `${id}.json`)
    atomicWrite(file, `${JSON.stringify(def, null, 2)}\n`)
    return { ok: true, file }
  }

  /** Snapshot the template into the instance if the project has no local definition for it yet. */
  ensureTemplateSnapshot(project, extensionId) {
    const id = typeof extensionId === 'string' ? extensionId.trim() : ''
    if (id === '' || id === BASE_EXTENSION_ID) return { ok: true, skipped: true }
    const file = path.join(this.projectDir(project), 'extensions', `${id}.json`)
    if (fs.existsSync(file)) return { ok: true, file, existing: true }
    return this._snapshotTemplate(project, id)
  }

  /** Normalize + validate every annotation of a board against the project's merged extension (used by the web save route). */
  normalizeBoardAnnotations(project, rawBoard) {
    const board = normalizeBoard(rawBoard, path.basename(this.projectDir(project)))
    // resolve / snapshot the selected template for this instance (fails with a clear error if unknown)
    const snap = this.ensureTemplateSnapshot(project, board.extension)
    if (!snap.ok) return { ok: false, errors: [`扩展模板不可用：${(snap.errors ?? []).join('；')}`], board }
    const extInfo = this.extensionForBoard(project, board)
    const ext = extInfo.merged
    if (!extInfo.ok) return { ok: false, errors: extInfo.errors.map(e => `扩展：${e}`), board }
    const errors = []
    const anns = []
    const seen = new Set()
    const rawList = Array.isArray(rawBoard?.annotations) ? rawBoard.annotations : []
    rawList.forEach((raw, index) => {
      if (typeof raw !== 'object' || raw === null) {
        errors.push(`第 ${index + 1} 条不是对象`)
        return
      }
      const id = typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim() : ''
      if (id === '') {
        errors.push(`第 ${index + 1} 条缺少 id`)
        return
      }
      if (seen.has(id)) errors.push(`标注 id 重复：${id}`)
      seen.add(id)
      const stamp = nowIso()
      const existing = {
        id,
        category: raw.category,
        shape: raw.shape,
        title: typeof raw.title === 'string' ? raw.title : '',
        description: typeof raw.description === 'string' ? raw.description : '',
        tags: Array.isArray(raw.tags) ? raw.tags : [],
        color: raw.color,
        layer: raw.layer,
        props: typeof raw.props === 'object' && raw.props !== null ? raw.props : {},
        parentId: typeof raw.parentId === 'string' ? raw.parentId : undefined,
        author: typeof raw.author === 'string' ? raw.author : 'manual',
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : stamp,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : stamp,
      }
      const n = normalizeAnnotationInput({ ...raw, layer: raw.layer }, { board, ext, existing })
      if (!n.ok) {
        errors.push(`[${raw.title || raw.id || '?'}] ${n.errors.join('；')}`)
        return
      }
      const ann = n.annotation
      ann.id = id
      ann.createdAt = existing.createdAt
      ann.updatedAt = existing.updatedAt
      ann.author = existing.author
      // a category with role=timeline_region defaults to a timeline region (unless explicitly disabled)
      const catDef = ext.categoriesById[ann.category]
      if (catDef && catDef.role === 'timeline_region' && raw.timelineRegion !== false && ann.timelineRegion !== true && isAreaShape(ann.shape)) {
        ann.timelineRegion = true
      }
      anns.push(ann)
    })
    board.annotations = anns
    // arrow links: endpoints must exist, ids unique; meaning label/description kept as configured
    const rawLinks = Array.isArray(rawBoard?.links) ? rawBoard.links : []
    const links = []
    const linkIds = new Set()
    rawLinks.forEach((raw, index) => {
      if (typeof raw !== 'object' || raw === null) {
        errors.push(`第 ${index + 1} 条箭头不是对象`)
        return
      }
      const id = typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim() : ''
      if (id === '') {
        errors.push(`第 ${index + 1} 条箭头缺少 id`)
        return
      }
      if (linkIds.has(id)) errors.push(`箭头 id 重复：${id}`)
      linkIds.add(id)
      const stamp = nowIso()
      const existing = {
        id,
        from: raw.from,
        to: raw.to,
        label: typeof raw.label === 'string' ? raw.label : '',
        description: typeof raw.description === 'string' ? raw.description : '',
        color: raw.color,
        bidirectional: raw.bidirectional === true,
        dashed: raw.dashed === true,
        author: typeof raw.author === 'string' ? raw.author : 'manual',
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : stamp,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : stamp,
      }
      const n = normalizeLink(raw, { board, existing })
      if (!n.ok) {
        errors.push(`[箭头 ${raw.id || index + 1}] ${n.errors.join('；')}`)
        return
      }
      const link = n.link
      link.id = id
      link.createdAt = existing.createdAt
      link.updatedAt = existing.updatedAt
      link.author = existing.author
      links.push(link)
    })
    board.links = links
    return { ok: errors.length === 0, errors, board }
  }

  // ── annotations ──
  addAnnotation(project, input, { author = 'ai' } = {}) {
    const board = this.loadBoard(project)
    const ext = this.extensionForBoard(project, board).merged
    const rawId = typeof input?.id === 'string' ? input.id.trim() : ''
    if (rawId !== '') {
      if (!isValidAnnotationId(rawId)) return { ok: false, errors: [`标注 id 不合法：${rawId}（字母数字/中文开头，允许 . _ -，最长 64）`] }
      if (board.annotations.some(a => a.id === rawId)) return { ok: false, errors: [`标注 id 已存在：${rawId}`] }
    }
    const normalized = normalizeAnnotationInput(input, { board, ext, id: rawId !== '' ? rawId : undefined })
    if (!normalized.ok) return { ok: false, errors: normalized.errors }
    const ann = normalized.annotation
    ann.id = rawId !== '' ? rawId : makeAnnotationId(board)
    if (author) ann.author = author
    board.annotations.push(ann)
    const saved = this.saveBoard(project, board)
    return { ok: true, annotation: ann, board: saved }
  }

  addAnnotations(project, items, { author = 'ai' } = {}) {
    if (!Array.isArray(items)) return { ok: false, errors: ['items 必须是数组'] }
    const board = this.loadBoard(project)
    const ext = this.extensionForBoard(project, board).merged
    const added = []
    const errors = []
    let working = board
    items.forEach((input, index) => {
      const rawId = typeof input?.id === 'string' ? input.id.trim() : ''
      if (rawId !== '') {
        if (!isValidAnnotationId(rawId)) {
          errors.push(`第 ${index + 1} 条：标注 id 不合法：${rawId}（字母数字/中文开头，允许 . _ -，最长 64）`)
          return
        }
        if (working.annotations.some(a => a.id === rawId)) {
          errors.push(`第 ${index + 1} 条：标注 id 已存在：${rawId}`)
          return
        }
      }
      const normalized = normalizeAnnotationInput(input, { board: working, ext, id: rawId !== '' ? rawId : undefined })
      if (!normalized.ok) {
        errors.push(`第 ${index + 1} 条：${normalized.errors.join('；')}`)
        return
      }
      const ann = normalized.annotation
      ann.id = rawId !== '' ? rawId : makeAnnotationId(working)
      if (author) ann.author = author
      working.annotations.push(ann)
      added.push(ann)
    })
    let saved = board
    if (added.length > 0) saved = this.saveBoard(project, working)
    return { ok: errors.length === 0, added, errors, board: saved }
  }

  updateAnnotation(project, id, patch, { author = null } = {}) {
    const board = this.loadBoard(project)
    const ext = this.extensionForBoard(project, board).merged
    const idx = board.annotations.findIndex(a => a.id === id)
    if (idx < 0) return { ok: false, errors: [`找不到标注：${id}`] }
    const existing = board.annotations[idx]
    const src = typeof patch === 'object' && patch !== null ? patch : {}
    const normalized = normalizeAnnotationInput(src, { board, ext, existing })
    if (!normalized.ok) return { ok: false, errors: normalized.errors }
    const ann = normalized.annotation
    ann.id = existing.id
    ann.createdAt = existing.createdAt
    ann.author = author ?? existing.author ?? 'manual'
    board.annotations[idx] = ann
    // pure translation of a parent region moves all descendant annotations with it
    const kids = descendantIds(board, existing.id)
    if (kids.size > 0 && existing.shape && ann.shape) {
      const tr = shapeTranslation(existing.shape, ann.shape)
      if (tr && (Math.abs(tr.dx) > 1e-9 || Math.abs(tr.dy) > 1e-9)) {
        const stamp = nowIso()
        for (const a of board.annotations) {
          if (!kids.has(a.id)) continue
          a.shape = translateShape(a.shape, tr.dx, tr.dy)
          a.updatedAt = stamp
        }
      }
    }
    const saved = this.saveBoard(project, board)
    return { ok: true, annotation: ann, board: saved }
  }

  deleteAnnotation(project, id) {
    const board = this.loadBoard(project)
    const idx = board.annotations.findIndex(a => a.id === id)
    if (idx < 0) return { ok: false, error: `找不到标注：${id}` }
    const dead = new Set([id, ...descendantIds(board, id)])
    board.annotations = board.annotations.filter(a => !dead.has(a.id))
    if (Array.isArray(board.links)) board.links = board.links.filter(l => !dead.has(l.from) && !dead.has(l.to))
    this.saveBoard(project, board)
    return { ok: true, id, removed: dead.size, removedChildren: dead.size - 1 }
  }

  clearAnnotations(project, { category = '', layer = '' } = {}) {
    const board = this.loadBoard(project)
    const before = board.annotations.length
    if (category === '' && layer === '') {
      board.annotations = []
    } else {
      board.annotations = board.annotations.filter(a => {
        if (category !== '' && a.category !== category) return true
        if (layer !== '' && a.layer !== layer) return true
        return false
      })
    }
    // drop orphaned descendants whose parent was removed by the filter
    let changed = true
    while (changed) {
      changed = false
      const ids = new Set(board.annotations.map(a => a.id))
      const kept = board.annotations.filter(a => !a.parentId || ids.has(a.parentId))
      if (kept.length !== board.annotations.length) {
        board.annotations = kept
        changed = true
      }
    }
    const keptIds = new Set(board.annotations.map(a => a.id))
    if (Array.isArray(board.links)) board.links = board.links.filter(l => keptIds.has(l.from) && keptIds.has(l.to))
    this.saveBoard(project, board)
    return { ok: true, removed: before - board.annotations.length, remaining: board.annotations.length }
  }

  // ── arrow links (箭头指示) ──
  addLink(project, input, { author = 'ai' } = {}) {
    const board = this.loadBoard(project)
    const normalized = normalizeLink(input, { board })
    if (!normalized.ok) return { ok: false, errors: normalized.errors }
    const link = normalized.link
    link.id = makeLinkId(board)
    if (author) link.author = author
    board.links = Array.isArray(board.links) ? board.links : []
    board.links.push(link)
    const saved = this.saveBoard(project, board)
    return { ok: true, link: (saved.links ?? []).find(l => l.id === link.id) ?? link, board: saved }
  }

  updateLink(project, id, patch, { author = null } = {}) {
    const board = this.loadBoard(project)
    const links = Array.isArray(board.links) ? board.links : []
    const idx = links.findIndex(l => l.id === id)
    if (idx < 0) return { ok: false, errors: [`找不到箭头：${id}`] }
    const existing = links[idx]
    const normalized = normalizeLink(typeof patch === 'object' && patch !== null ? patch : {}, { board, existing })
    if (!normalized.ok) return { ok: false, errors: normalized.errors }
    const link = normalized.link
    link.id = existing.id
    link.createdAt = existing.createdAt
    link.updatedAt = nowIso()
    link.author = author ?? existing.author ?? 'manual'
    links[idx] = link
    board.links = links
    const saved = this.saveBoard(project, board)
    return { ok: true, link: (saved.links ?? []).find(l => l.id === id) ?? link, board: saved }
  }

  deleteLink(project, id) {
    const board = this.loadBoard(project)
    const links = Array.isArray(board.links) ? board.links : []
    if (!links.some(l => l.id === id)) return { ok: false, error: `找不到箭头：${id}` }
    board.links = links.filter(l => l.id !== id)
    this.saveBoard(project, board)
    return { ok: true, id }
  }

  // ── export ──
  exportBoard(project, format = 'markdown') {
    const board = this.loadBoard(project)
    const extInfo = this.extensionForBoard(project, board)
    const ext = extInfo.merged
    const dir = path.join(this.projectDir(project), 'exports')
    fs.mkdirSync(dir, { recursive: true })
    const fmtName = String(format).toLowerCase()
    let file
    let content
    if (fmtName === 'markdown' || fmtName === 'md') {
      file = path.join(dir, `${project}.md`)
      content = exportMarkdown(board, ext)
    } else if (fmtName === 'svg') {
      file = path.join(dir, `${project}.svg`)
      // exports/<id>.svg sits one level below the project root: point the background at ../images/...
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
      content = exportSvg(svgBoard, ext)
    } else if (fmtName === 'json' || fmtName === 'board') {
      file = path.join(dir, `${project}.json`)
      content = `${JSON.stringify(board, null, 2)}\n`
    } else if (fmtName === 'summary' || fmtName === 'txt') {
      file = path.join(dir, `${project}.txt`)
      content = `${boardSummary(board, ext)}\n`
    } else {
      return { ok: false, error: `不支持的导出格式：${format}（可用 markdown / svg / json / summary）` }
    }
    atomicWrite(file, content)
    return { ok: true, format: fmtName, file, relPath: `exports/${path.basename(file)}`, bytes: Buffer.byteLength(content, 'utf8') }
  }

  summary(project) {
    const board = this.loadBoard(project)
    const ext = this.extensionForBoard(project, board).merged
    return boardSummary(board, ext)
  }
}

export { base64ToBuffer }
