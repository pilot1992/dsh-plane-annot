/**
 * dsh-plane-annot data schema: boards, annotations, extensions and exports.
 *
 * Everything here is pure (no file system). The board JSON is the AI-readable
 * source of truth; these helpers validate it, merge extension schemas, render
 * human/AI readable text and export Markdown / SVG.
 */

export const SCHEMA = 'plane-annot/1'
export const SHAPE_KINDS = ['point', 'line', 'polyline', 'rect', 'ellipse', 'polygon']
export const FIELD_TYPES = ['text', 'textarea', 'number', 'boolean', 'select', 'color']
export const AREA_SHAPE_KINDS = ['rect', 'ellipse', 'polygon']
export const CATEGORY_ROLES = ['timeline_region']
export const DEFAULT_LAYERS = [
  { id: 'regions', name: '区域', visible: true, locked: false },
  { id: 'routes', name: '路线 / 划线', visible: true, locked: false },
  { id: 'objects', name: '物体 / 事件', visible: true, locked: false },
  { id: 'notes', name: '笔记', visible: true, locked: false },
]
export const DEFAULT_GRID = { cellWidth: 16, cellHeight: 16, originX: 0, originY: 0, label: '格' }
export const DEFAULT_PALETTE = ['#4dd0e1', '#7bd88f', '#ffd166', '#f78c6c', '#ff6b81', '#9d8cff', '#64b5f6', '#b0bec5']

export function nowIso() {
  return new Date().toISOString()
}

function isPlainObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function num(v, fallback = 0) {
  const n = typeof v === 'number' ? v : Number.parseFloat(v)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback
}

function finiteNum(v) {
  const n = typeof v === 'number' ? v : Number.parseFloat(v)
  return Number.isFinite(n)
}

export function normalizeColor(v, fallback = '#64b5f6') {
  if (typeof v !== 'string') return fallback
  const t = v.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(t)) return t.toLowerCase()
  if (/^#[0-9a-fA-F]{3}$/.test(t)) return `#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}`.toLowerCase()
  return fallback
}

// ───────────────────────── extensions ─────────────────────────

export function normalizeExtension(raw, source = 'unknown') {
  const errors = []
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ['扩展必须是 JSON 对象'] }
  }
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(id)) errors.push('扩展 id 不合法（字母数字开头，允许 . _ -，最长 64）')
  const name = typeof raw.name === 'string' && raw.name.trim() !== '' ? raw.name.trim() : id
  const description = typeof raw.description === 'string' ? raw.description.trim() : ''
  let extendsList = []
  if (typeof raw.extends === 'string' && raw.extends.trim() !== '') extendsList = [raw.extends.trim()]
  else if (Array.isArray(raw.extends)) extendsList = raw.extends.filter(x => typeof x === 'string' && x.trim() !== '').map(x => x.trim())

  const categories = []
  const seen = new Set()
  if (Array.isArray(raw.categories)) {
    raw.categories.forEach((c, index) => {
      if (!isPlainObject(c)) {
        errors.push(`categories[${index}] 必须是对象`)
        return
      }
      const cid = typeof c.id === 'string' ? c.id.trim() : ''
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(cid)) {
        errors.push(`categories[${index}].id 不合法`)
        return
      }
      if (seen.has(cid)) {
        errors.push(`类别 id 重复：${cid}`)
        return
      }
      seen.add(cid)
      const defaultShape = SHAPE_KINDS.includes(c.defaultShape) ? c.defaultShape : 'point'
      const fields = []
      const fieldKeys = new Set()
      if (Array.isArray(c.fields)) {
        c.fields.forEach((f, fi) => {
          if (!isPlainObject(f)) {
            errors.push(`类别 ${cid} 的 fields[${fi}] 必须是对象`)
            return
          }
          const key = typeof f.key === 'string' ? f.key.trim() : ''
          if (!/^[a-zA-Z0-9_][a-zA-Z0-9_]{0,63}$/.test(key)) {
            errors.push(`类别 ${cid} 的字段 key 不合法：${key}`)
            return
          }
          if (fieldKeys.has(key)) {
            errors.push(`类别 ${cid} 字段 key 重复：${key}`)
            return
          }
          fieldKeys.add(key)
          const type = FIELD_TYPES.includes(f.type) ? f.type : 'text'
          const field = {
            key,
            label: typeof f.label === 'string' && f.label.trim() !== '' ? f.label.trim() : key,
            type,
            default: f.default === undefined ? (type === 'boolean' ? false : type === 'number' ? 0 : type === 'select' ? (Array.isArray(f.options) && f.options[0] ? (typeof f.options[0] === 'string' ? f.options[0] : f.options[0].value ?? '') : '') : '') : f.default,
            required: f.required === true,
          }
          if (typeof f.placeholder === 'string') field.placeholder = f.placeholder
          if (finiteNum(f.min)) field.min = num(f.min)
          if (finiteNum(f.max)) field.max = num(f.max)
          if (finiteNum(f.step)) field.step = num(f.step)
          if (type === 'select') {
            const opts = []
            if (Array.isArray(f.options)) {
              for (const o of f.options) {
                if (typeof o === 'string') opts.push({ value: o, label: o })
                else if (isPlainObject(o) && typeof o.value === 'string') opts.push({ value: o.value, label: typeof o.label === 'string' && o.label !== '' ? o.label : o.value })
              }
            }
            if (opts.length === 0) opts.push({ value: '', label: '（未定义选项）' })
            field.options = opts
            if (!opts.some(o => o.value === field.default)) field.default = opts[0].value
          } else if (type !== 'number' && type !== 'boolean') {
            field.default = typeof field.default === 'string' ? field.default : ''
          } else if (type === 'number') {
            field.default = finiteNum(field.default) ? num(field.default) : 0
          } else {
            field.default = field.default === true
          }
          fields.push(field)
        })
      }
      categories.push({
        id: cid,
        name: typeof c.name === 'string' && c.name.trim() !== '' ? c.name.trim() : cid,
        color: normalizeColor(c.color, '#64b5f6'),
        glyph: typeof c.glyph === 'string' && c.glyph !== '' ? c.glyph.slice(0, 4) : '●',
        defaultShape,
        description: typeof c.description === 'string' ? c.description.trim() : '',
        role: CATEGORY_ROLES.includes(c.role) ? c.role : '',
        fields,
      })
    })
  }
  let grid = null
  if (isPlainObject(raw.grid)) {
    grid = {
      cellWidth: num(raw.grid.cellWidth, 16) || 16,
      cellHeight: num(raw.grid.cellHeight, 16) || 16,
      originX: num(raw.grid.originX, 0),
      originY: num(raw.grid.originY, 0),
      label: typeof raw.grid.label === 'string' ? raw.grid.label : '格',
    }
  }
  const palette = Array.isArray(raw.palette)
    ? raw.palette.filter(x => typeof x === 'string').map(x => normalizeColor(x, '#64b5f6')).slice(0, 32)
    : []
  return {
    ok: errors.length === 0,
    errors,
    extension: { id, name, description, extends: extendsList, grid, palette, categories, source },
  }
}

/** Merge extension layers (base first, then overrides). Categories with the same id are replaced in place. */
/**
 * Standalone (extends: null) template definition built from a merged extension.
 * Used to snapshot a template into an instance and to ship portable bundles.
 */
export function standaloneExtensionDef(ext) {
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

/**
 * Merge an extension chain (base template first, then parent templates, then the
 * final template). The base template's categories are FIXED: templates can add
 * new categories, and for base categories they can only append new fields —
 * base category metadata and base fields are never removed or replaced.
 */
export function mergeExtensions(chain) {
  const merged = {
    id: chain.length > 0 ? chain[chain.length - 1].id : 'generic',
    name: chain.length > 0 ? chain[chain.length - 1].name : '通用平面标注',
    description: chain.length > 0 ? chain[chain.length - 1].description : '',
    chain: chain.map(e => e.id),
    grid: null,
    palette: [],
    categories: [],
    categoriesById: {},
  }
  const baseExt = chain.length > 0 && chain[0].id === 'generic' ? chain[0] : null
  const baseCategoryIds = new Set(baseExt ? baseExt.categories.map(c => c.id) : [])
  for (const ext of chain) {
    merged.id = ext.id
    merged.name = ext.name
    if (ext.description !== '') merged.description = ext.description
    if (ext.grid !== null) merged.grid = { ...ext.grid }
    if (ext.palette.length > 0) merged.palette = ext.palette.slice()
    for (const cat of ext.categories) {
      const existing = merged.categoriesById[cat.id]
      if (!existing) {
        merged.categories.push(cat)
        merged.categoriesById[cat.id] = cat
        continue
      }
      const isFixedBaseCategory = baseCategoryIds.has(cat.id) && ext !== baseExt
      if (isFixedBaseCategory) {
        // fixed base category: keep its identity/metadata and all base field keys;
        // templates may refine a base field (same key) and append new fields, never remove base fields
        const mergedCat = { ...existing, fields: existing.fields.slice() }
        for (const f of cat.fields ?? []) {
          const fi = mergedCat.fields.findIndex(x => x.key === f.key)
          if (fi >= 0) mergedCat.fields[fi] = f
          else mergedCat.fields.push(f)
        }
        const idx = merged.categories.indexOf(existing)
        merged.categories[idx] = mergedCat
        merged.categoriesById[cat.id] = mergedCat
      } else {
        const idx = merged.categories.indexOf(existing)
        merged.categories[idx] = cat
        merged.categoriesById[cat.id] = cat
      }
    }
  }
  if (merged.grid === null) merged.grid = { ...DEFAULT_GRID }
  if (merged.palette.length === 0) merged.palette = DEFAULT_PALETTE.slice()
  return merged
}

/**
 * Resolve an extension template from an id → extension map.
 * The fixed base template (`generic`) is ALWAYS included first, even when a
 * template does not declare `extends`; templates cannot remove or replace base
 * categories. Returns { ok, merged, errors }.
 */
export function resolveExtension(byId, extensionId) {
  const target = typeof extensionId === 'string' && extensionId.trim() !== '' ? extensionId.trim() : 'generic'
  const chain = []
  const seen = new Set()
  const errors = []
  const baseExt = byId.get('generic')
  if (baseExt === undefined) errors.push('缺少基础模板：generic')
  else if (target !== 'generic') {
    chain.push(baseExt)
    seen.add('generic')
  }
  const visit = (id) => {
    if (id === 'generic' && seen.has('generic')) return
    if (seen.has(id)) {
      errors.push(`扩展继承出现循环：${id}`)
      return
    }
    seen.add(id)
    const ext = byId.get(id)
    if (ext === undefined) {
      errors.push(`找不到扩展模板：${id}`)
      return
    }
    for (const parent of ext.extends) visit(parent)
    chain.push(ext)
  }
  visit(target)
  if (chain.length === 0) {
    return { ok: false, errors, merged: mergeExtensions([]) }
  }
  return { ok: errors.length === 0, errors, merged: mergeExtensions(chain) }
}

// ───────────────────────── shapes ─────────────────────────

/** Validate/normalize a shape object into the canonical geometry stored on an annotation. */
export function normalizeShape(input) {
  if (!isPlainObject(input)) return { ok: false, error: 'shape 必须是对象，例如 {"kind":"point","x":10,"y":20}' }
  let kind = typeof input.kind === 'string' ? input.kind.trim().toLowerCase() : ''
  if (kind === 'arrow') kind = 'line'
  if (!SHAPE_KINDS.includes(kind)) {
    // infer from fields for convenience
    if (Array.isArray(input.points)) kind = input.polygon === true ? 'polygon' : 'polyline'
    else if ('cx' in input || 'rx' in input) kind = 'ellipse'
    else if ('w' in input || 'h' in input) kind = 'rect'
    else if ('x1' in input || 'y1' in input || 'x2' in input || 'y2' in input) kind = 'line'
    else if ('x' in input || 'y' in input) kind = 'point'
    else return { ok: false, error: `不支持的 shape.kind：${String(input.kind ?? '')}（可用：${SHAPE_KINDS.join(' / ')}）` }
  }
  const arrow = input.arrow === true
  if (kind === 'point') {
    if (!finiteNum(input.x) || !finiteNum(input.y)) return { ok: false, error: 'point 需要数字 x、y' }
    return { ok: true, shape: { kind, x: num(input.x), y: num(input.y) } }
  }
  if (kind === 'line') {
    if (!finiteNum(input.x1) || !finiteNum(input.y1) || !finiteNum(input.x2) || !finiteNum(input.y2)) {
      return { ok: false, error: 'line 需要数字 x1、y1、x2、y2' }
    }
    return { ok: true, shape: { kind, x1: num(input.x1), y1: num(input.y1), x2: num(input.x2), y2: num(input.y2), arrow } }
  }
  if (kind === 'rect') {
    if (!finiteNum(input.x) || !finiteNum(input.y) || !finiteNum(input.w) || !finiteNum(input.h)) {
      return { ok: false, error: 'rect 需要数字 x、y、w、h' }
    }
    const w = Math.abs(num(input.w))
    const h = Math.abs(num(input.h))
    if (w < 1 || h < 1) return { ok: false, error: 'rect 的 w、h 必须大于 0' }
    return { ok: true, shape: { kind, x: num(Math.min(num(input.x), num(input.x) + num(input.w))), y: num(Math.min(num(input.y), num(input.y) + num(input.h))), w, h } }
  }
  if (kind === 'ellipse') {
    if (!finiteNum(input.cx) || !finiteNum(input.cy) || !finiteNum(input.rx) || !finiteNum(input.ry)) {
      return { ok: false, error: 'ellipse 需要数字 cx、cy、rx、ry' }
    }
    const rx = Math.abs(num(input.rx))
    const ry = Math.abs(num(input.ry))
    if (rx < 1 || ry < 1) return { ok: false, error: 'ellipse 的 rx、ry 必须大于 0' }
    return { ok: true, shape: { kind, cx: num(input.cx), cy: num(input.cy), rx, ry } }
  }
  // polyline / polygon
  const rawPoints = Array.isArray(input.points) ? input.points : []
  const points = []
  for (const p of rawPoints) {
    if (Array.isArray(p) && p.length >= 2 && finiteNum(p[0]) && finiteNum(p[1])) points.push([num(p[0]), num(p[1])])
    else if (isPlainObject(p) && finiteNum(p.x) && finiteNum(p.y)) points.push([num(p.x), num(p.y)])
    else return { ok: false, error: `${kind} 的 points 每一项必须是 [x, y] 数字对` }
  }
  const min = kind === 'polygon' ? 3 : 2
  if (points.length < min) return { ok: false, error: `${kind} 至少需要 ${min} 个点（当前 ${points.length}）` }
  if (kind === 'polygon') return { ok: true, shape: { kind, points } }
  return { ok: true, shape: { kind, points, arrow, closed: input.closed === true } }
}

export function shapeBounds(shape) {
  if (shape.kind === 'point') return { x: shape.x, y: shape.y, w: 0, h: 0 }
  if (shape.kind === 'line') return { x: Math.min(shape.x1, shape.x2), y: Math.min(shape.y1, shape.y2), w: Math.abs(shape.x2 - shape.x1), h: Math.abs(shape.y2 - shape.y1) }
  if (shape.kind === 'rect') return { x: shape.x, y: shape.y, w: shape.w, h: shape.h }
  if (shape.kind === 'ellipse') return { x: shape.cx - shape.rx, y: shape.cy - shape.ry, w: shape.rx * 2, h: shape.ry * 2 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const [x, y] of shape.points) {
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

/** If `after` is a pure translation of `before` (same kind, same size/shape), return {dx,dy}; otherwise null. */
export function shapeTranslation(before, after) {
  if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return null
  if (before.kind !== after.kind) return null
  if (before.kind === 'point') return { dx: num(after.x, 0) - num(before.x, 0), dy: num(after.y, 0) - num(before.y, 0) }
  if (before.kind === 'line') {
    const dx1 = num(after.x1, 0) - num(before.x1, 0)
    const dy1 = num(after.y1, 0) - num(before.y1, 0)
    const dx2 = num(after.x2, 0) - num(before.x2, 0)
    const dy2 = num(after.y2, 0) - num(before.y2, 0)
    if (Math.abs(dx1 - dx2) > 1e-6 || Math.abs(dy1 - dy2) > 1e-6) return null
    return { dx: dx1, dy: dy1 }
  }
  if (before.kind === 'rect') {
    if (Math.abs(num(before.w, 0) - num(after.w, 0)) > 1e-6 || Math.abs(num(before.h, 0) - num(after.h, 0)) > 1e-6) return null
    return { dx: num(after.x, 0) - num(before.x, 0), dy: num(after.y, 0) - num(before.y, 0) }
  }
  if (before.kind === 'ellipse') {
    if (Math.abs(num(before.rx, 0) - num(after.rx, 0)) > 1e-6 || Math.abs(num(before.ry, 0) - num(after.ry, 0)) > 1e-6) return null
    return { dx: num(after.cx, 0) - num(before.cx, 0), dy: num(after.cy, 0) - num(before.cy, 0) }
  }
  const bp = Array.isArray(before.points) ? before.points : []
  const ap = Array.isArray(after.points) ? after.points : []
  if (bp.length === 0 || bp.length !== ap.length) return null
  const dx = num(ap[0][0], 0) - num(bp[0][0], 0)
  const dy = num(ap[0][1], 0) - num(bp[0][1], 0)
  for (let i = 1; i < bp.length; i += 1) {
    if (Math.abs((num(ap[i][0], 0) - num(bp[i][0], 0)) - dx) > 1e-6) return null
    if (Math.abs((num(ap[i][1], 0) - num(bp[i][1], 0)) - dy) > 1e-6) return null
  }
  return { dx, dy }
}

/** Translate a shape by (dx, dy) without changing its kind/size. */
export function translateShape(shape, dx, dy) {
  if (!shape || typeof shape !== 'object') return shape
  const ddx = num(dx, 0)
  const ddy = num(dy, 0)
  if (shape.kind === 'point') return { ...shape, x: num(shape.x, 0) + ddx, y: num(shape.y, 0) + ddy }
  if (shape.kind === 'line') return { ...shape, x1: num(shape.x1, 0) + ddx, y1: num(shape.y1, 0) + ddy, x2: num(shape.x2, 0) + ddx, y2: num(shape.y2, 0) + ddy }
  if (shape.kind === 'rect') return { ...shape, x: num(shape.x, 0) + ddx, y: num(shape.y, 0) + ddy }
  if (shape.kind === 'ellipse') return { ...shape, cx: num(shape.cx, 0) + ddx, cy: num(shape.cy, 0) + ddy }
  if (Array.isArray(shape.points)) return { ...shape, points: shape.points.map(([x, y]) => [num(x, 0) + ddx, num(y, 0) + ddy]) }
  return shape
}

/** All descendant annotation ids of `id` (children, grandchildren, ...). Cycle-safe. */
export function descendantIds(board, id) {
  const anns = board?.annotations ?? []
  const out = new Set()
  let changed = true
  while (changed) {
    changed = false
    for (const a of anns) {
      if (!a || !a.id || a.id === id || out.has(a.id)) continue
      if (a.parentId && (a.parentId === id || out.has(a.parentId))) {
        out.add(a.id)
        changed = true
      }
    }
  }
  return out
}

export function isDescendantOf(board, childId, ancestorId) {
  const map = new Map((board?.annotations ?? []).map(a => [a.id, a]))
  let cur = map.get(childId)
  const seen = new Set()
  while (cur && cur.parentId) {
    if (seen.has(cur.id)) return false
    seen.add(cur.id)
    if (cur.parentId === ancestorId) return true
    cur = map.get(cur.parentId)
  }
  return false
}

function fmt(n) {
  const r = Math.round(num(n) * 100) / 100
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

function pointInPolygon(px, py, pts) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1]
    const hit = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi)
    if (hit) inside = !inside
  }
  return inside
}

export function isAreaShape(shape) {
  return !!shape && AREA_SHAPE_KINDS.includes(shape.kind)
}

/** Representative anchor of a shape (point / line midpoint / bounds center of area shapes). */
export function shapeAnchor(shape) {
  if (!shape) return { x: 0, y: 0 }
  if (shape.kind === 'point') return { x: shape.x, y: shape.y }
  if (shape.kind === 'line') return { x: (shape.x1 + shape.x2) / 2, y: (shape.y1 + shape.y2) / 2 }
  const b = shapeBounds(shape)
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 }
}

export function pointInShape(shape, px, py) {
  if (!shape) return false
  if (shape.kind === 'rect') return px >= shape.x && px <= shape.x + shape.w && py >= shape.y && py <= shape.y + shape.h
  if (shape.kind === 'ellipse') {
    const nx = (px - shape.cx) / Math.max(shape.rx, 1e-6)
    const ny = (py - shape.cy) / Math.max(shape.ry, 1e-6)
    return nx * nx + ny * ny <= 1
  }
  if (shape.kind === 'polygon') return pointInPolygon(px, py, shape.points ?? [])
  return false
}

function shapeArea(shape) {
  if (!shape) return Infinity
  if (shape.kind === 'rect') return shape.w * shape.h
  if (shape.kind === 'ellipse') return Math.PI * shape.rx * shape.ry
  if (shape.kind === 'polygon') {
    const pts = shape.points ?? []
    let a = 0
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]
    return Math.abs(a) / 2
  }
  return Infinity
}

// ───────────────────────── offset & time helpers ─────────────────────────

/**
 * Normalize an offset-direction indicator (偏移方向指示).
 * Accepts {dx,dy}, {x,y}, or {distance,angle} / {length,angle} (angle degrees: 0 = right, 90 = down, clockwise).
 * Returns { ok, offset: {dx,dy} | null, error? } — a zero vector means "no indicator" (null).
 */
export function normalizeOffset(input) {
  if (input === null || input === undefined || input === false) return { ok: true, offset: null }
  if (input === true) return { ok: false, error: 'offset 需要 {dx,dy} 或 {distance,angle}（例如 {"dx":48,"dy":-24}）' }
  if (!isPlainObject(input)) return { ok: false, error: 'offset 必须是对象，例如 {"dx":48,"dy":-24} 或 {"distance":48,"angle":-26.6}' }
  if (input.enabled === false) return { ok: true, offset: null }
  let dx = 0
  let dy = 0
  if (finiteNum(input.dx) || finiteNum(input.dy)) {
    dx = num(input.dx, 0)
    dy = num(input.dy, 0)
  } else if (finiteNum(input.x) || finiteNum(input.y)) {
    dx = num(input.x, 0)
    dy = num(input.y, 0)
  } else if (finiteNum(input.distance) || finiteNum(input.length) || finiteNum(input.angle)) {
    const dist = num(input.distance !== undefined ? input.distance : input.length, 0)
    const ang = num(input.angle, 0) * Math.PI / 180
    dx = num(Math.cos(ang) * dist)
    dy = num(Math.sin(ang) * dist)
  } else if (input.enabled === false || Object.keys(input).length === 0) {
    return { ok: true, offset: null }
  } else {
    return { ok: false, error: 'offset 需要数字 dx、dy，或者 distance/length + angle（角度：度，0=右，顺时针）' }
  }
  if (Math.hypot(dx, dy) < 0.01) return { ok: true, offset: null }
  // note: free-text explanation of what this offset refers to / what is moving (generic, no fixed vocabulary)
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 240) : ''
  const offset = { dx: num(dx), dy: num(dy) }
  if (note !== '') offset.note = note
  return { ok: true, offset }
}

/**
 * Normalize a timeline span (时间轴维度): {start,duration} or [start,duration] in seconds.
 * Returns { ok, time: {start,duration} | null, error? }.
 */
export function normalizeTime(input) {
  if (input === null || input === undefined || input === false) return { ok: true, time: null }
  let start
  let duration = 3
  if (Array.isArray(input)) {
    start = num(input[0], NaN)
    if (input.length > 1 && input[1] !== undefined && input[1] !== null) duration = num(input[1], NaN)
  } else if (isPlainObject(input)) {
    start = finiteNum(input.start) ? num(input.start) : (finiteNum(input.at) ? num(input.at) : NaN)
    if (finiteNum(input.duration)) duration = num(input.duration)
    else if (finiteNum(input.len)) duration = num(input.len)
    else if (finiteNum(input.length)) duration = num(input.length)
    else if (input.duration === undefined) duration = 3
    else duration = NaN
  } else if (finiteNum(input)) {
    start = num(input)
  } else {
    return { ok: false, error: 'time 必须是 {start,duration}（秒）或 [start,duration]' }
  }
  if (!Number.isFinite(start) || start < 0) return { ok: false, error: 'time.start 必须 ≥ 0（秒）' }
  if (!Number.isFinite(duration) || duration <= 0) return { ok: false, error: 'time.duration 必须 > 0（秒）' }
  return { ok: true, time: { start: num(start), duration: num(duration) } }
}

const DIR_LABELS = ['右', '右下', '下', '左下', '左', '左上', '上', '右上']

export function offsetInfo(offset, grid) {
  const dx = num(offset?.dx, 0)
  const dy = num(offset?.dy, 0)
  const dist = Math.hypot(dx, dy)
  let ang = Math.atan2(dy, dx) * 180 / Math.PI
  if (Object.is(ang, -0)) ang = 0
  const sector = ((Math.round(ang / 45) % 8) + 8) % 8
  const g = grid ?? DEFAULT_GRID
  const cell = ((g.cellWidth || 16) + (g.cellHeight || 16)) / 2
  return {
    dx, dy, distance: num(dist), angle: num(ang),
    dir: DIR_LABELS[sector],
    gridDistance: cell > 0 ? num(dist / cell) : 0,
    note: typeof offset?.note === 'string' ? offset.note.trim() : '',
    text: `dx=${dx >= 0 ? '+' : ''}${fmt(dx)}, dy=${dy >= 0 ? '+' : ''}${fmt(dy)} · 长度 ${fmt(dist)}px` +
      (cell > 0 ? ` ≈ ${fmt(dist / cell)}${g.label || '格'}` : '') +
      ` · 方向 ${fmt(ang)}°（${DIR_LABELS[sector]}）`,
  }
}

export function offsetText(offset, grid) {
  if (!offset) return ''
  const info = offsetInfo(offset, grid)
  return (info.note !== '' ? `「${info.note}」— ` : '') + `向${info.dir}移动 ${fmt(info.distance)}px` +
    (info.gridDistance > 0 ? `（≈ ${fmt(info.gridDistance)}${(grid ?? DEFAULT_GRID).label || '格'}）` : '') +
    ` · ${info.text}`
}

export function timeText(time) {
  if (!time) return ''
  const start = num(time.start, 0)
  const dur = num(time.duration, 0)
  return `[${fmt(start)}s → ${fmt(num(start + dur))}s]（时长 ${fmt(dur)}s）`
}

// ───────────────────────── timelines (独立时间轴：显式引用标注 + 说明) ─────────────────────────

export function makeTimelineId(board) {
  const used = new Set((board?.timelines ?? []).map(t => t.id))
  for (let i = 0; i < 50; i += 1) {
    const id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    if (!used.has(id)) return id
  }
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function makeTimelineItemId(timeline) {
  const used = new Set((timeline?.items ?? []).map(it => it.id))
  for (let i = 0; i < 50; i += 1) {
    const id = `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    if (!used.has(id)) return id
  }
  return `ti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Normalize one timeline item: explicit reference to an annotation + time span + note. */
export function normalizeTimelineItem(input, { existing = null, id = null } = {}) {
  const errors = []
  const src = isPlainObject(input) ? input : {}
  const annotationId = typeof src.annotationId === 'string' ? src.annotationId.trim()
    : (typeof src.annotation === 'string' ? src.annotation.trim() : (existing?.annotationId ?? ''))
  if (annotationId === '') errors.push('时间轴条目缺少 annotationId（被引用的标注 id）')
  const rawStart = src.start !== undefined ? src.start : existing?.start
  let start = 0
  if (rawStart === undefined) start = 0
  else if (!finiteNum(rawStart)) errors.push('start 必须是数字（秒）')
  else start = num(rawStart)
  if (Number.isFinite(start) && start < 0) errors.push('start 必须 ≥ 0（秒）')
  const rawDur = src.duration !== undefined ? src.duration : existing?.duration
  let duration = 3
  if (rawDur === undefined) duration = 3
  else if (!finiteNum(rawDur)) errors.push('duration 必须是数字（秒）')
  else duration = num(rawDur)
  if (Number.isFinite(duration) && duration <= 0) errors.push('duration 必须 > 0（秒）')
  const note = typeof src.note === 'string' ? src.note.trim().slice(0, 500) : (existing?.note ?? '')
  // external reference: required for annotations outside the timeline's linked region (not an internal descendant)
  const external = src.external !== undefined ? src.external === true : (existing?.external === true)
  if (errors.length > 0) return { ok: false, errors }
  return {
    ok: true,
    item: {
      id: existing ? existing.id : (typeof id === 'string' && id !== '' ? id : (typeof src.id === 'string' && src.id.trim() !== '' ? src.id.trim() : makeTimelineItemId(null))),
      annotationId,
      start: num(start),
      duration: num(duration),
      note,
      ...(external ? { external: true } : {}),
    },
  }
}

/** Normalize a timeline: title/description + explicit item references. */
export function normalizeTimeline(input, { existing = null, id = null } = {}) {
  const errors = []
  const src = isPlainObject(input) ? input : {}
  const title = typeof src.title === 'string' && src.title.trim() !== '' ? src.title.trim().slice(0, 120)
    : (existing?.title ?? '时间轴')
  const description = typeof src.description === 'string' ? src.description.trim().slice(0, 2000) : (existing?.description ?? '')
  const color = normalizeColor(src.color ?? existing?.color ?? '#ffd166', '#ffd166')
  let regionId = existing?.regionId ?? ''
  if (src.regionId !== undefined) {
    if (src.regionId === null || src.regionId === '') regionId = ''
    else if (typeof src.regionId !== 'string') errors.push('regionId 必须是区域标注 id 或 null')
    else regionId = src.regionId.trim()
  }
  let items = Array.isArray(existing?.items) ? existing.items : []
  if (src.items !== undefined) {
    if (!Array.isArray(src.items)) errors.push('items 必须是数组')
    else {
      items = []
      const seenIds = new Set()
      const seenAnn = new Set()
      src.items.forEach((raw, index) => {
        const n = normalizeTimelineItem(raw, { id: isPlainObject(raw) && typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id.trim() : null })
        if (!n.ok) { errors.push(`items[${index}]：${n.errors.join('；')}`); return }
        const item = n.item
        if (item.id === '' || seenIds.has(item.id)) item.id = makeTimelineItemId({ items })
        if (seenAnn.has(item.annotationId)) { errors.push(`items[${index}]：标注 ${item.annotationId} 在同一条时间轴中重复引用`); return }
        seenIds.add(item.id)
        seenAnn.add(item.annotationId)
        items.push(item)
      })
    }
  }
  if (errors.length > 0) return { ok: false, errors }
  const stamp = nowIso()
  return {
    ok: true,
    timeline: {
      id: existing ? existing.id : (typeof id === 'string' && id !== '' ? id : (typeof src.id === 'string' && src.id.trim() !== '' ? src.id.trim() : '')),
      title,
      description,
      color,
      ...(regionId !== '' ? { regionId } : {}),
      items,
      author: typeof src.author === 'string' && src.author !== '' ? src.author : (existing?.author ?? (typeof src.id === 'string' && src.id !== '' ? 'manual' : 'manual')),
      createdAt: typeof src.createdAt === 'string' ? src.createdAt : (existing?.createdAt ?? stamp),
      updatedAt: stamp,
    },
  }
}

/** Legacy (pre-v4) timeline regions → explicit timelines (only annotations that actually had time). */
function migrateLegacyTimelines(rawBoard, rawAnns) {
  const anns = rawAnns.filter(a => a && typeof a === 'object')
  const regions = anns.filter(a => a.timelineRegion === true && a.shape && isAreaShape(a.shape))
  if (regions.length === 0) return []
  const regionIds = new Set(regions.map(r => r.id))
  const areaOf = (sh) => { try { return shapeArea(sh) } catch { return Infinity } }
  const inside = (sh, x, y) => { try { return pointInShape(sh, x, y) } catch { return false } }
  const out = []
  regions.forEach((r, index) => {
    const items = []
    for (const a of anns) {
      if (!a || regionIds.has(a.id) || a.time === undefined || a.time === null) continue
      const nt = normalizeTime(a.time)
      if (!nt.ok) continue
      let anchor = null
      try { anchor = shapeAnchor(a.shape) } catch { anchor = null }
      if (!anchor) continue
      let best = null
      let bestArea = Infinity
      for (const rr of regions) {
        if (rr.id === a.id) continue
        if (!inside(rr.shape, anchor.x, anchor.y)) continue
        const area = areaOf(rr.shape)
        if (area < bestArea) { best = rr; bestArea = area }
      }
      if (!best || best.id !== r.id) continue
      items.push({ id: `ti-legacy-${a.id}`, annotationId: a.id, start: nt.time.start, duration: nt.time.duration, note: '' })
    }
    items.sort((x, y) => x.start - y.start)
    out.push({
      id: `t-legacy-${r.id || index}`,
      title: typeof r.title === 'string' && r.title !== '' ? r.title : '时间轴',
      description: typeof r.description === 'string' ? r.description : '',
      color: '#ffd166',
      regionId: r.id,
      items,
      author: 'migration',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    })
  })
  return out
}

function normalizeTimelinesList(raw) {
  if (!Array.isArray(raw)) return []
  const out = []
  const seen = new Set()
  for (const item of raw) {
    if (!isPlainObject(item)) continue
    const n = normalizeTimeline(item, {})
    if (!n.ok) continue
    const t = n.timeline
    let id = typeof item.id === 'string' && item.id.trim() !== '' ? item.id.trim() : ''
    if (id === '' || seen.has(id)) id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    t.id = id
    seen.add(id)
    out.push(t)
  }
  return out
}

/** Per-timeline view: explicit items (each references an annotation), sorted by start; end = max end time. */
export function timelineView(board) {
  const annById = new Map((board?.annotations ?? []).map(a => [a.id, a]))
  const out = []
  for (const t of (Array.isArray(board?.timelines) ? board.timelines : [])) {
    const timed = []
    const seenAnn = new Set()
    for (const it of (Array.isArray(t.items) ? t.items : [])) {
      const ann = annById.get(it.annotationId)
      if (!ann || seenAnn.has(it.annotationId)) continue
      seenAnn.add(it.annotationId)
      const start = num(it.start, 0)
      const duration = num(it.duration, 3) > 0 ? num(it.duration, 3) : 3
      timed.push({
        ...ann,
        id: ann.id,
        annotationId: ann.id,
        itemId: it.id,
        start,
        duration,
        time: { start, duration },
        timelineNote: typeof it.note === 'string' ? it.note : '',
        timelineId: t.id,
        external: it.external === true,
      })
    }
    timed.sort((a, b) => (a.start - b.start) || (b.duration - a.duration))
    let end = 0
    for (const it of timed) end = Math.max(end, it.start + it.duration)
    const regionId = typeof t.regionId === 'string' ? t.regionId : ''
    const region = regionId !== '' ? (annById.get(regionId) ?? null) : null
    out.push({
      id: t.id,
      title: t.title || '时间轴',
      description: t.description ?? '',
      color: t.color || '#ffd166',
      regionId,
      region,
      timed,
      untimed: [],
      end: num(end),
      count: timed.length,
    })
  }
  return out
}

/**
 * Internal hierarchy of a timeline region:
 * - the region annotation itself is the root (not selectable as an item);
 * - an annotation is INTERNAL when it is inside the region's interior (its anchor lies inside the region or an
 *   internal area annotation) or is a child/descendant (via parentId) of an internal annotation / the region;
 * - internal annotations nest level by level (geometric innermost containment + explicit parentId);
 * - annotations outside the region, or with a parentId chain whose parent is outside the region, are EXTERNAL
 *   (must be referenced with item.external = true).
 * Returns childrenOf (parent id → ordered child ids), parentOf (child id → parent id), internalIds, byId.
 */
export function timelineRegionHierarchy(board, regionId) {
  const empty = { ok: false, errors: [], region: null, internalIds: new Set(), parentOf: new Map(), childrenOf: new Map(), byId: new Map() }
  const anns = Array.isArray(board?.annotations) ? board.annotations : []
  const byId = new Map(anns.map(a => [a.id, a]))
  const region = byId.get(regionId)
  if (!region) return { ...empty, errors: [`关联区域不存在：${regionId}`], byId }
  if (!isAreaShape(region.shape)) return { ...empty, region, errors: [`regionId 只能指向矩形/椭圆/多边形区域形状：${regionId}`], byId }
  const areaOf = (shape) => { try { return shapeArea(shape) } catch { return Infinity } }
  const inside = (container, ann) => {
    if (!container || !ann || container.id === ann.id) return false
    try {
      const p = shapeAnchor(ann.shape)
      return pointInShape(container.shape, p.x, p.y)
    } catch { return false }
  }
  const internal = new Set()
  let changed = true
  while (changed) {
    changed = false
    for (const a of anns) {
      if (a.id === regionId || internal.has(a.id)) continue
      const hasParent = typeof a.parentId === 'string' && a.parentId !== '' && byId.has(a.parentId)
      if (hasParent) {
        if (a.parentId === regionId || internal.has(a.parentId)) {
          internal.add(a.id)
          changed = true
        }
        continue
      }
      // no (valid) parentId: geometrically inside the region or an already-internal area annotation
      const containers = [region, ...anns.filter(c => internal.has(c.id) && isAreaShape(c.shape))]
      if (containers.some(c => inside(c, a))) {
        internal.add(a.id)
        changed = true
      }
    }
  }
  const parentOf = new Map()
  for (const a of anns) {
    if (!internal.has(a.id)) continue
    const hasParent = typeof a.parentId === 'string' && a.parentId !== '' && byId.has(a.parentId) && (a.parentId === regionId || internal.has(a.parentId))
    if (hasParent) {
      parentOf.set(a.id, a.parentId)
      continue
    }
    let best = region
    let bestArea = areaOf(region.shape)
    for (const c of anns) {
      if (c.id === a.id || c.id === regionId) continue
      if (!internal.has(c.id) || !isAreaShape(c.shape)) continue
      if (!inside(c, a)) continue
      const ar = areaOf(c.shape)
      if (ar < bestArea || (ar === bestArea && c.id !== regionId && best.id === regionId)) {
        best = c
        bestArea = ar
      }
    }
    parentOf.set(a.id, best.id)
  }
  const childrenOf = new Map()
  for (const a of anns) {
    if (!internal.has(a.id)) continue
    const pid = parentOf.get(a.id) || regionId
    if (!childrenOf.has(pid)) childrenOf.set(pid, [])
    childrenOf.get(pid).push(a.id)
  }
  return { ok: true, errors: [], region, internalIds: internal, parentOf, childrenOf, byId }
}

/**
 * Check a timeline's item references against its linked region:
 * - internal descendants are allowed by default (external should be false/omitted);
 * - non-internal annotations require external: true (外部引用);
 * - the region itself cannot be referenced as an item;
 * - internal items marked external:true produce a warning (not an error).
 */
export function timelineScopeCheck(board, timeline) {
  const errors = []
  const warnings = []
  const regionId = typeof timeline?.regionId === 'string' ? timeline.regionId.trim() : ''
  if (regionId === '') return { errors, warnings }
  const h = timelineRegionHierarchy(board, regionId)
  if (!h.ok) {
    for (const e of h.errors) errors.push(e)
    return { errors, warnings }
  }
  const items = Array.isArray(timeline.items) ? timeline.items : []
  for (const it of items) {
    const ann = h.byId.get(it.annotationId)
    if (!ann) continue // missing annotation is reported by the regular reference checks
    const label = `「${ann.title || ann.id}」[${ann.id}]`
    if (it.annotationId === regionId) {
      errors.push(`时间轴条目不能引用关联区域自身：${label}`)
      continue
    }
    if (!h.internalIds.has(it.annotationId)) {
      if (it.external !== true) {
        errors.push(`标注${label}不在时间轴区域「${h.region.title || h.region.id}」内部（非子级标注）；如需引用请设置 external:true（外部引用）`)
      }
    } else if (it.external === true) {
      warnings.push(`标注${label}是时间轴区域内部标注，不需要标记 external:true（外部引用）`)
    }
  }
  return { errors, warnings }
}

/** Text view of every timeline (AI-readable / used by the timeline tool action). */
export function timelineText(board, ext) {
  const tv = timelineView(board)
  if (tv.length === 0) return ''
  const grid = ext?.grid ?? board?.grid ?? DEFAULT_GRID
  const lines = []
  for (const t of tv) {
    lines.push(`时间轴「${t.title}」[${t.id}] · ${t.count} 项 · 总时长 ${fmt(t.end)}s` + (t.region ? ` · 关联区域「${t.region.title || t.region.id}」[${t.region.id}]` : ''))
    if (t.description) lines.push(`  说明: ${t.description.replace(/\n/g, '\n        ')}`)
    for (const a of t.timed) {
      lines.push(`  [${fmt(a.start)}s → ${fmt(a.start + a.duration)}s]（${fmt(a.duration)}s）${a.title}（${a.category}, ${a.id}）` +
        (a.external === true ? ' · 外部引用' : '') +
        (a.timelineNote ? ` · 时间轴说明：${a.timelineNote}` : '') +
        (a.description ? ` — ${a.description.replace(/\n/g, ' ')}` : '') +
        (a.offset ? ` · 偏移：${offsetText(a.offset, grid)}` : ''))
    }
    if (t.count === 0) lines.push('  （还没有引用标注；把想要的标注加入这条时间轴并填写说明即可）')
  }
  return lines.join('\n')
}

// ───────────────────────── board references (引用其它标注板) ─────────────────────────

export function makeReferenceId(board) {
  const used = new Set((board?.references ?? []).map(r => r.id))
  for (let i = 0; i < 50; i += 1) {
    const id = `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    if (!used.has(id)) return id
  }
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function normalizeReference(input, { existing = null, id = null } = {}) {
  const errors = []
  const src = isPlainObject(input) ? input : {}
  const project = typeof src.project === 'string' ? src.project.trim()
    : (typeof src.board === 'string' ? src.board.trim() : (existing?.project ?? ''))
  if (project === '') errors.push('引用缺少 project（被引用的标注板项目 id）')
  else if (project.length > 64 || /[\\/]/.test(project) || project === '.' || project === '..') errors.push(`引用标注板 id 不合法：${project}`)
  const note = typeof src.note === 'string' ? src.note.trim().slice(0, 500) : (existing?.note ?? '')
  if (errors.length > 0) return { ok: false, errors }
  const stamp = nowIso()
  return {
    ok: true,
    reference: {
      id: existing ? existing.id : (typeof id === 'string' && id !== '' ? id : (typeof src.id === 'string' && src.id.trim() !== '' ? src.id.trim() : '')),
      project,
      note,
      author: typeof src.author === 'string' && src.author !== '' ? src.author : (existing?.author ?? 'manual'),
      createdAt: typeof src.createdAt === 'string' ? src.createdAt : (existing?.createdAt ?? stamp),
      updatedAt: stamp,
    },
  }
}

function normalizeReferencesList(raw) {
  if (!Array.isArray(raw)) return []
  const out = []
  const seen = new Set()
  for (const item of raw) {
    const n = normalizeReference(item, {})
    if (!n.ok) continue
    const r = n.reference
    let id = typeof item.id === 'string' && item.id.trim() !== '' ? item.id.trim() : ''
    if (id === '' || seen.has(id)) id = `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    r.id = id
    seen.add(id)
    out.push(r)
  }
  return out
}

export function referencesText(board) {
  const refs = Array.isArray(board?.references) ? board.references : []
  if (refs.length === 0) return ''
  const lines = [`引用标注板（${refs.length} 个）——修改前建议先读取这些标注板作为参考：`]
  for (const r of refs) {
    lines.push(`- [${r.id}] 标注板 ${r.project}` + (r.note ? ` — ${r.note}` : '') + '（用 get_board project=' + r.project + ' / summary 读取）')
  }
  return lines.join('\n')
}

/** Convert pixel coordinates to tile/格 coordinates using the grid. */
export function toGrid(px, py, grid) {
  const g = grid ?? DEFAULT_GRID
  const cw = g.cellWidth || 16
  const ch = g.cellHeight || 16
  const tx = (px - (g.originX || 0)) / cw
  const ty = (py - (g.originY || 0)) / ch
  return { x: Math.round(tx * 100) / 100, y: Math.round(ty * 100) / 100, cellX: Math.floor(tx), cellY: Math.floor(ty) }
}

export function fromGrid(tileX, tileY, grid) {
  const g = grid ?? DEFAULT_GRID
  return {
    x: num((g.originX || 0) + tileX * (g.cellWidth || 16)),
    y: num((g.originY || 0) + tileY * (g.cellHeight || 16)),
  }
}

/** Human/AI-readable one-line description of a shape, including 格 coordinates when a grid is available. */
export function describeShape(shape, grid) {
  const g = grid ?? null
  const cell = (x, y) => g === null ? '' : ` [格 ${fmt(toGrid(x, y, g).x)},${fmt(toGrid(x, y, g).y)}]`
  if (shape.kind === 'point') return `point (${fmt(shape.x)}, ${fmt(shape.y)})${cell(shape.x, shape.y)}`
  if (shape.kind === 'line') {
    return `line (${fmt(shape.x1)}, ${fmt(shape.y1)}) → (${fmt(shape.x2)}, ${fmt(shape.y2)})${shape.arrow ? ' [箭头]' : ''}${cell(shape.x1, shape.y1)}${cell(shape.x2, shape.y2)}`
  }
  if (shape.kind === 'rect') {
    const a = cell(shape.x, shape.y)
    const b = cell(shape.x + shape.w, shape.y + shape.h)
    return `rect x=${fmt(shape.x)}, y=${fmt(shape.y)}, w=${fmt(shape.w)}, h=${fmt(shape.h)}${a}${b}`
  }
  if (shape.kind === 'ellipse') {
    return `ellipse center (${fmt(shape.cx)}, ${fmt(shape.cy)}) rx=${fmt(shape.rx)} ry=${fmt(shape.ry)}${cell(shape.cx, shape.cy)}`
  }
  const pts = shape.points.map(([x, y]) => `(${fmt(x)}, ${fmt(y)})`).join(' ')
  const b = shapeBounds(shape)
  return `${shape.kind} ${shape.points.length} 点: ${pts}${shape.arrow ? ' [箭头]' : ''}${cell(b.x, b.y)}${cell(b.x + b.w, b.y + b.h)}`
}

export function shapeToSvg(shape, color, selected = false) {
  const stroke = color
  const fill = `${color}22`
  if (shape.kind === 'point') {
    return `<circle cx="${fmt(shape.x)}" cy="${fmt(shape.y)}" r="6" fill="${color}" stroke="#0b0d10" stroke-width="2"/>`
  }
  if (shape.kind === 'line') {
    return `<line x1="${fmt(shape.x1)}" y1="${fmt(shape.y1)}" x2="${fmt(shape.x2)}" y2="${fmt(shape.y2)}" stroke="${stroke}" stroke-width="3" stroke-linecap="round"${shape.arrow ? ' marker-end="url(#pa-arrow)"' : ''}/>`
  }
  if (shape.kind === 'rect') {
    return `<rect x="${fmt(shape.x)}" y="${fmt(shape.y)}" width="${fmt(shape.w)}" height="${fmt(shape.h)}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`
  }
  if (shape.kind === 'ellipse') {
    return `<ellipse cx="${fmt(shape.cx)}" cy="${fmt(shape.cy)}" rx="${fmt(shape.rx)}" ry="${fmt(shape.ry)}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`
  }
  const pts = shape.points.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ')
  if (shape.kind === 'polygon') {
    return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`
  }
  return `<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${shape.arrow ? ' marker-end="url(#pa-arrow)"' : ''}/>`
}

export function shapeLabelPos(shape) {
  const b = shapeBounds(shape)
  if (shape.kind === 'point') return { x: shape.x + 10, y: shape.y - 10 }
  return { x: b.x + 4, y: b.y - 6 }
}

// ───────────────────────── board & annotations ─────────────────────────

export function defaultBoard({ id, title = '', description = '', width = 1280, height = 720, extension = 'generic' } = {}) {
  return {
    schema: SCHEMA,
    id: id || 'untitled',
    title: title || id || '未命名标注板',
    description: description || '',
    canvas: {
      width: Math.max(1, num(width, 1280)),
      height: Math.max(1, num(height, 720)),
      background: { type: 'none', src: '', opacity: 1, visible: true },
    },
    extension: extension || 'generic',
    layers: DEFAULT_LAYERS.map(l => ({ ...l })),
    annotations: [],
    links: [],
    timelines: [],
    references: [],
    meta: { createdAt: nowIso(), updatedAt: nowIso(), revision: 0 },
  }
}

export function normalizeBoard(raw, fallbackId = 'untitled') {
  const b = isPlainObject(raw) ? raw : {}
  const base = defaultBoard({ id: typeof b.id === 'string' && b.id !== '' ? b.id : fallbackId })
  const out = {
    schema: SCHEMA,
    id: base.id,
    title: typeof b.title === 'string' && b.title !== '' ? b.title : base.title,
    description: typeof b.description === 'string' ? b.description : '',
    canvas: {
      width: Math.max(1, num(b.canvas?.width, 1280)),
      height: Math.max(1, num(b.canvas?.height, 720)),
      background: {
        type: b.canvas?.background?.type === 'image' ? 'image' : 'none',
        src: typeof b.canvas?.background?.src === 'string' ? b.canvas.background.src : '',
        opacity: Math.min(1, Math.max(0, num(b.canvas?.background?.opacity, 1))),
        visible: b.canvas?.background?.visible !== false,
      },
    },
    extension: typeof b.extension === 'string' && b.extension.trim() !== '' ? b.extension.trim() : 'generic',
    layers: [...DEFAULT_LAYERS.map(l => ({ ...l }))],
    annotations: [],
    links: Array.isArray(b.links) ? b.links.filter(a => isPlainObject(a)) : [],
    timelines: [],
    references: normalizeReferencesList(b.references),
    meta: {
      createdAt: typeof b.meta?.createdAt === 'string' ? b.meta.createdAt : nowIso(),
      updatedAt: typeof b.meta?.updatedAt === 'string' ? b.meta.updatedAt : nowIso(),
      revision: Number.isFinite(Number(b.meta?.revision)) ? Math.max(0, Math.floor(Number(b.meta.revision))) : 0,
    },
    grid: isPlainObject(b.grid) ? { ...DEFAULT_GRID, ...b.grid } : null,
    extensions: Array.isArray(b.extensions) ? b.extensions.filter(x => typeof x === 'string' && x !== '') : [],
    coordinateSystem: 'pixels (origin top-left, x right, y down)',
    units: 'px',
    schemaVersion: 1,
  }
  const rawAnns = Array.isArray(b.annotations) ? b.annotations.filter(a => isPlainObject(a)) : []
  // timelines: explicit timelines win; otherwise migrate legacy timelineRegion/time data
  out.timelines = Array.isArray(b.timelines) ? normalizeTimelinesList(b.timelines) : migrateLegacyTimelines(b, rawAnns)
  // legacy time/timelineRegion flags are replaced by explicit timelines; drop them from loaded annotations
  out.annotations = rawAnns.map(a => {
    if (a.time === undefined && a.timelineRegion === undefined) return a
    const c = { ...a }
    delete c.time
    delete c.timelineRegion
    return c
  })
  if (Array.isArray(b.layers)) {
    const seen = new Set()
    const layers = []
    for (const l of b.layers) {
      if (!isPlainObject(l) || typeof l.id !== 'string' || l.id === '' || seen.has(l.id)) continue
      seen.add(l.id)
      layers.push({ id: l.id, name: typeof l.name === 'string' && l.name !== '' ? l.name : l.id, visible: l.visible !== false, locked: l.locked === true })
    }
    if (layers.length > 0) out.layers = layers
  }
  return out
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.filter(t => typeof t === 'string' && t.trim() !== '').map(t => t.trim()).slice(0, 32)
  if (typeof tags === 'string') return tags.split(/[,，]/).map(t => t.trim()).filter(t => t !== '').slice(0, 32)
  return []
}

export function normalizeAnnotationInput(input, { board, ext, existing = null, id = null } = {}) {
  const errors = []
  const src = isPlainObject(input) ? input : {}
  // accept geometry shorthand at the top level (x/y, x1..y2, points, cx..ry, w/h)
  const shapeSource = isPlainObject(src.shape) ? src.shape : null
  let shapeInput = shapeSource
  if (shapeInput === null) {
    const geo = {}
    for (const k of ['kind', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'w', 'h', 'cx', 'cy', 'rx', 'ry', 'points', 'arrow', 'closed', 'polygon']) {
      if (src[k] !== undefined) geo[k] = src[k]
    }
    if (Object.keys(geo).length > 0) shapeInput = geo
  }
  let shape = existing ? existing.shape : null
  if (shapeInput !== null) {
    const ns = normalizeShape(shapeInput)
    if (!ns.ok) errors.push(ns.error)
    else shape = ns.shape
  }
  if (shape === null && errors.length === 0) errors.push('缺少 shape 几何（如 shape:{kind:"point",x:..,y:..}，或直接给 x/y、x1/y1/x2/y2、x/y/w/h、cx/cy/rx/ry、points）')

  const category = typeof src.category === 'string' && src.category.trim() !== '' ? src.category.trim() : (existing ? existing.category : '')
  let cat = null
  if (category === '') {
    errors.push('缺少 category（标注类别 id，可用 list_extensions 查看）')
  } else if (ext && ext.categoriesById) {
    cat = ext.categoriesById[category] ?? null
    if (cat === null && Object.keys(ext.categoriesById).length > 0) {
      errors.push(`未知类别 "${category}"；当前扩展 ${ext.id} 可用类别：${ext.categories.map(c => c.id).join(' / ')}`)
    }
  }

  // props: merge existing, fill defaults from category fields
  const props = existing ? { ...existing.props } : {}
  if (isPlainObject(src.props)) {
    for (const [k, v] of Object.entries(src.props)) props[k] = v
  }
  if (cat !== null) {
    for (const f of cat.fields) {
      if (props[f.key] === undefined) props[f.key] = f.default
      if (f.required) {
        const v = props[f.key]
        if (v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isNaN(v))) {
          errors.push(`属性 "${f.label}"（props.${f.key}）必填`)
        }
      }
      if (f.type === 'number' && props[f.key] !== '' && props[f.key] !== undefined && props[f.key] !== null) {
        const n = Number(props[f.key])
        if (!Number.isFinite(n)) errors.push(`属性 "${f.label}"（props.${f.key}）必须是数字`)
        else {
          let v = n
          if (f.min !== undefined) v = Math.max(f.min, v)
          if (f.max !== undefined) v = Math.min(f.max, v)
          props[f.key] = v
        }
      } else if (f.type === 'boolean') {
        props[f.key] = props[f.key] === true || props[f.key] === 'true'
      } else if (f.type === 'select') {
        const allowed = (f.options ?? []).map(o => o.value)
        if (props[f.key] !== undefined && props[f.key] !== '' && !allowed.includes(String(props[f.key]))) {
          errors.push(`属性 "${f.label}" 的值 "${props[f.key]}" 不在可选项内（${allowed.join(' / ')}）`)
        } else if (typeof props[f.key] !== 'string') {
          props[f.key] = String(props[f.key] ?? '')
        }
      }
    }
  }
  const layers = board?.layers ?? DEFAULT_LAYERS
  const explicitLayer = typeof src.layer === 'string' ? src.layer.trim() : ''
  let layer = explicitLayer !== '' ? explicitLayer : (existing && typeof existing.layer === 'string' ? existing.layer : '')
  if (layer === '') {
    // pick a layer by shape family (same inference the browser UI uses)
    layer = shape && ['rect', 'ellipse', 'polygon'].includes(shape.kind) ? 'regions'
      : shape && ['line', 'polyline'].includes(shape.kind) ? 'routes'
        : category === 'note' ? 'notes' : 'objects'
    if (!layers.some(l => l.id === layer)) layer = layers[0]?.id ?? 'objects'
  } else if (!layers.some(l => l.id === layer)) {
    if (explicitLayer !== '') errors.push(`未知图层 "${layer}"；可用图层：${layers.map(l => l.id).join(' / ')}`)
    else layer = layers[0]?.id ?? 'objects'
  }
  const title = typeof src.title === 'string' ? src.title.trim() : (existing ? existing.title : '')
  const description = typeof src.description === 'string' ? src.description : (existing ? existing.description : '')
  const tags = src.tags !== undefined ? normalizeTags(src.tags) : (existing ? existing.tags : [])
  const color = normalizeColor(src.color ?? existing?.color ?? cat?.color ?? '#64b5f6', cat?.color ?? '#64b5f6')
  // optional common properties: offset direction indicator / timeline time / timeline-region flag
  let offset = existing && existing.offset ? existing.offset : null
  if (src.offset !== undefined) {
    const no = normalizeOffset(src.offset)
    if (!no.ok) errors.push(no.error)
    else offset = no.offset
  }
  // legacy annotation.time / annotation.timelineRegion are no longer used; timelines reference annotations explicitly (board.timelines)
  // optional parentId: nested inside an area annotation (sub-region annotation / 子区域标注)
  let parentId = existing && typeof existing.parentId === 'string' ? existing.parentId : ''
  if (src.parentId !== undefined) {
    if (src.parentId === null || src.parentId === '') parentId = ''
    else if (typeof src.parentId !== 'string') errors.push('parentId 必须是父区域标注 id（字符串）或 null')
    else parentId = src.parentId.trim()
  }
  if (parentId !== '') {
    const selfId = existing ? existing.id : id
    if (selfId && parentId === selfId) errors.push('parentId 不能指向标注自身')
    const parent = (board?.annotations ?? []).find(a => a.id === parentId)
    if (!parent) errors.push(`父区域不存在：${parentId}`)
    else {
      if (!isAreaShape(parent.shape)) errors.push(`parentId 只能指向矩形/椭圆/多边形区域形状的标注（${parentId} 是 ${parent.shape?.kind}）`)
      // cycle check (walk parent chain)
      const seen = new Set()
      let cur = parent
      while (cur && cur.id) {
        if (selfId && cur.id === selfId) { errors.push('parentId 形成了循环引用'); break }
        if (seen.has(cur.id)) break
        seen.add(cur.id)
        cur = cur.parentId ? (board?.annotations ?? []).find(a => a.id === cur.parentId) : null
      }
    }
  }
  if (existing && shape && !isAreaShape(shape) && (board?.annotations ?? []).some(a => a.parentId === existing.id)) {
    errors.push('该标注有子标注，父区域必须是矩形/椭圆/多边形区域形状，不能改成非区域形状')
  }
  if (errors.length > 0) return { ok: false, errors }
  const stamp = nowIso()
  return {
    ok: true,
    annotation: {
      id: existing ? existing.id : (id || ''),
      category,
      type: shape.kind,
      shape,
      title: title !== '' ? title : (cat?.name ?? category),
      description,
      tags,
      color,
      layer,
      props,
      ...(offset ? { offset } : {}),
      ...(parentId !== '' ? { parentId } : {}),
      author: typeof src.author === 'string' && src.author !== '' ? src.author : (existing?.author ?? 'manual'),
      createdAt: existing ? existing.createdAt : stamp,
      updatedAt: stamp,
    },
  }
}

function shortId() {
  return `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function makeAnnotationId(board) {
  const used = new Set((board.annotations ?? []).map(a => a.id))
  let id = shortId()
  let guard = 0
  while (used.has(id) && guard < 20) {
    id = shortId()
    guard += 1
  }
  return id
}

// ───────────────────────── arrow links (箭头指示：两个标注之间的连线) ─────────────────────────

export function makeLinkId(board) {
  const exists = new Set((board?.links ?? []).map(l => l.id))
  for (let i = 0; i < 50; i += 1) {
    const id = `l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    if (!exists.has(id)) return id
  }
  return `l-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Normalize an arrow link joining two annotations. The meaning is freely configured
 * through `label` (short relation, e.g. "会追向") and `description` (what it means).
 */
export function normalizeLink(input, { board, existing = null, id = null } = {}) {
  const errors = []
  const src = isPlainObject(input) ? input : {}
  const anns = board?.annotations ?? []
  const ids = new Set(anns.map(a => a.id))
  const from = typeof src.from === 'string' && src.from.trim() !== '' ? src.from.trim() : (existing?.from ?? '')
  const to = typeof src.to === 'string' && src.to.trim() !== '' ? src.to.trim() : (existing?.to ?? '')
  if (from === '') errors.push('缺少 from（起点标注 id）')
  else if (!ids.has(from)) errors.push(`from 标注不存在：${from}`)
  if (to === '') errors.push('缺少 to（终点标注 id）')
  else if (!ids.has(to)) errors.push(`to 标注不存在：${to}`)
  if (from !== '' && from === to) errors.push('from 和 to 不能是同一个标注')
  const label = typeof src.label === 'string' ? src.label.trim().slice(0, 120) : (existing?.label ?? '')
  const description = typeof src.description === 'string' ? src.description : (existing?.description ?? '')
  const color = normalizeColor(src.color ?? existing?.color ?? '#ffd166', '#ffd166')
  const bidirectional = src.bidirectional !== undefined ? src.bidirectional === true : (existing?.bidirectional === true)
  const dashed = src.dashed !== undefined ? src.dashed === true : (existing?.dashed === true)
  const physical = src.physical !== undefined ? src.physical !== false : (existing ? existing.physical !== false : true)
  let waypoints = Array.isArray(existing?.waypoints) ? existing.waypoints.map(w => ({ x: num(w.x, 0), y: num(w.y, 0) })) : []
  if (src.waypoints !== undefined) {
    if (src.waypoints === null) waypoints = []
    else if (!Array.isArray(src.waypoints)) errors.push('waypoints 必须是 [{x,y}] 数组或 null')
    else if (src.waypoints.length > 64) errors.push('waypoints 最多 64 个折点')
    else {
      waypoints = []
      for (let i = 0; i < src.waypoints.length; i += 1) {
        const w = src.waypoints[i]
        const wx = Array.isArray(w) ? w[0] : w?.x
        const wy = Array.isArray(w) ? w[1] : w?.y
        if (!finiteNum(wx) || !finiteNum(wy)) { errors.push(`waypoints[${i}] 必须是 {x,y} 或 [x,y]`); break }
        waypoints.push({ x: num(wx), y: num(wy) })
      }
    }
  }
  if (errors.length > 0) return { ok: false, errors }
  const stamp = nowIso()
  return {
    ok: true,
    link: {
      id: existing ? existing.id : (id || ''),
      from,
      to,
      label,
      description,
      color,
      bidirectional,
      dashed,
      physical,
      ...(waypoints.length > 0 ? { waypoints } : {}),
      author: typeof src.author === 'string' && src.author !== '' ? src.author : (existing?.author ?? 'manual'),
      createdAt: existing ? existing.createdAt : stamp,
      updatedAt: stamp,
    },
  }
}

export function linkArrow(link) {
  return link?.bidirectional === true ? '↔' : '→'
}

/** Human/AI-readable description of one link. */
export function linkText(link, board) {
  const fromAnn = (board?.annotations ?? []).find(a => a.id === link.from)
  const toAnn = (board?.annotations ?? []).find(a => a.id === link.to)
  const fromTitle = fromAnn ? (fromAnn.title || fromAnn.category) : link.from
  const toTitle = toAnn ? (toAnn.title || toAnn.category) : link.to
  const arrow = link.bidirectional ? '↔' : '→'
  const extra = `${link.physical === false ? '（仅图谱，无物理箭头）' : ''}${Array.isArray(link.waypoints) && link.waypoints.length > 0 ? `（折点 ${link.waypoints.length} 个）` : ''}`
  return `「${fromTitle}」[${link.from}] ${arrow} 「${toTitle}」[${link.to}] · 语义：${link.label || '关联'}${link.bidirectional ? '（双向）' : ''}${link.dashed ? '（虚线）' : ''}${extra}` +
    (link.description ? ` — ${link.description.replace(/\n/g, ' ')}` : '')
}

/** Lines describing all links (used by list_links / boardSummary). */
export function linksText(board) {
  const links = Array.isArray(board?.links) ? board.links : []
  if (links.length === 0) return ''
  const lines = [`箭头连线（${links.length} 条）：`]
  for (const l of links) lines.push(`- [${l.id}] ${linkText(l, board)}`)
  return lines.join('\n')
}

/** Describe one annotation in readable text (used by AI tools, markdown export, UI). */
export function annotationText(ann, ext, board) {
  const grid = ext?.grid ?? board?.grid ?? DEFAULT_GRID
  const cat = ext?.categoriesById?.[ann.category] ?? null
  const lines = []
  const title = ann.title ? `${ann.title}` : (cat?.name ?? ann.category)
  lines.push(`[${ann.id}] ${title}  (类别 ${ann.category}${cat ? ` · ${cat.name}` : ''} · ${ann.type})`)
  lines.push(`  形状: ${describeShape(ann.shape, grid)}`)
  if (ann.description) lines.push(`  说明: ${ann.description.replace(/\n/g, '\n        ')}`)
  if (ann.tags?.length) lines.push(`  标签: ${ann.tags.join(', ')}`)
  if (ann.layer) lines.push(`  图层: ${ann.layer}`)
  if (board) {
    const parent = ann.parentId ? (board.annotations ?? []).find(a => a.id === ann.parentId) : null
    if (ann.parentId) lines.push(`  所属父区域: 「${parent?.title ?? ann.parentId}」[${ann.parentId}]（子区域标注；坐标仍为地图全局像素）`)
    const kids = (board.annotations ?? []).filter(a => a.parentId === ann.id)
    if (kids.length > 0) {
      lines.push(`  子标注: ${kids.length} 条（${kids.map(k => `「${k.title || k.category}」[${k.id}]`).join('、')}）——进入该区域的子区域标注可查看/编辑内部细节`)
    }
  }
  if (ann.offset) lines.push(`  偏移方向指示: ${offsetText(ann.offset, grid)}`)
  if (board && Array.isArray(board.timelines)) {
    for (const t of board.timelines) {
      for (const it of (t.items ?? [])) {
        if (it.annotationId !== ann.id) continue
        lines.push(`  时间轴引用: 「${t.title}」[${t.id}] [${fmt(it.start)}s → ${fmt(num(it.start) + num(it.duration))}s]（${fmt(it.duration)}s）` +
          (it.external === true ? '（外部引用）' : '') +
          (it.note ? ` — 说明：${it.note}` : ''))
      }
    }
  }
  if (board && Array.isArray(board.links)) {
    for (const l of board.links) {
      if (l.from !== ann.id && l.to !== ann.id) continue
      const otherId = l.from === ann.id ? l.to : l.from
      const other = (board.annotations ?? []).find(a => a.id === otherId)
      const arrow = l.bidirectional ? '↔' : (l.from === ann.id ? '→' : '←')
      lines.push(`  箭头连线: ${arrow} 「${other?.title ?? otherId}」[${otherId}]（语义：${l.label || '关联'}${l.bidirectional ? '，双向' : ''}${l.dashed ? '，虚线' : ''}${l.physical === false ? '，仅图谱' : ''}${Array.isArray(l.waypoints) && l.waypoints.length ? `，折点 ${l.waypoints.length}` : ''}）` +
        (l.description ? ` — ${l.description.replace(/\n/g, ' ')}` : ''))
    }
  }
  if (cat) {
    const parts = []
    for (const f of cat.fields) {
      const v = ann.props?.[f.key]
      if (v === undefined || v === '' || v === null) continue
      if (f.type === 'boolean') parts.push(`${f.label}=${v ? '是' : '否'}`)
      else if (f.type === 'select') {
        const opt = (f.options ?? []).find(o => o.value === String(v))
        parts.push(`${f.label}=${opt ? opt.label : v}`)
      } else parts.push(`${f.label}=${v}`)
    }
    if (parts.length > 0) lines.push(`  属性: ${parts.join('；')}`)
    const extra = Object.keys(ann.props ?? {}).filter(k => !cat.fields.some(f => f.key === k))
    if (extra.length > 0) lines.push(`  其他属性: ${extra.map(k => `${k}=${JSON.stringify(ann.props[k])}`).join('；')}`)
  } else if (ann.props && Object.keys(ann.props).length > 0) {
    lines.push(`  属性: ${JSON.stringify(ann.props)}`)
  }
  return lines.join('\n')
}

/** Indented outline of annotations involved in sub-region hierarchy (parents + their children). */
export function hierarchyLines(board) {
  const anns = board?.annotations ?? []
  const byParent = new Map()
  for (const a of anns) {
    const pid = a.parentId && anns.some(x => x.id === a.parentId) ? a.parentId : ''
    if (!byParent.has(pid)) byParent.set(pid, [])
    byParent.get(pid).push(a)
  }
  const involved = new Set()
  for (const a of anns) {
    if (a.parentId && anns.some(x => x.id === a.parentId)) involved.add(a.id)
    if ((byParent.get(a.id) ?? []).length > 0) involved.add(a.id)
  }
  if (involved.size === 0) return ''
  const lines = []
  const seen = new Set()
  const walk = (ann, depth) => {
    if (seen.has(ann.id)) return
    seen.add(ann.id)
    lines.push(`${'  '.repeat(depth)}- 「${ann.title || ann.category}」[${ann.id}]（${ann.type || ann.shape?.kind}）`)
    for (const kid of byParent.get(ann.id) ?? []) {
      if (kid.parentId === ann.id) walk(kid, depth + 1)
    }
  }
  for (const root of anns) {
    if (!involved.has(root.id)) continue
    if (root.parentId && anns.some(x => x.id === root.parentId)) continue
    walk(root, 0)
  }
  return lines.join('\n')
}

/** Whole-board readable overview (AI can read this directly). */
export function boardSummary(board, ext) {
  const lines = []
  lines.push(`标注板: ${board.title} (id=${board.id})`)
  if (board.description) lines.push(`说明: ${board.description}`)
  lines.push(`画布: ${fmt(board.canvas.width)} × ${fmt(board.canvas.height)} px` + (board.canvas.background.type === 'image' ? ` · 背景图 ${board.canvas.background.src}` : ' · 无背景图'))
  lines.push(`扩展: ${ext.id}（${ext.name}）` + (ext.chain.length > 1 ? ` · 继承链 ${ext.chain.join(' → ')}` : ''))
  const g = ext.grid
  lines.push(`坐标: 像素原点左上、x 向右、y 向下；格 = ${fmt(g.cellWidth)}×${fmt(g.cellHeight)} px${g.originX || g.originY ? `，原点 (${g.originX},${g.originY})` : ''}`)
  lines.push(`图层: ${board.layers.map(l => `${l.id}(${l.name}${l.visible ? '' : ',隐藏'})`).join(' / ')}`)
  lines.push(`标注共 ${board.annotations.length} 条；类别：${ext.categories.map(c => `${c.id}(${c.name}) ${board.annotations.filter(a => a.category === c.id).length}`).join(' / ')}`)
  if (board.annotations.length > 0) {
    lines.push('')
    for (const ann of board.annotations) lines.push(annotationText(ann, ext, board))
  }
  const hl = hierarchyLines(board)
  if (hl !== '') {
    lines.push('')
    lines.push('区域层级（子区域标注）：')
    lines.push(hl)
  }
  const rf = referencesText(board)
  if (rf !== '') {
    lines.push('')
    lines.push(rf)
  }
  const lt = linksText(board)
  if (lt !== '') {
    lines.push('')
    lines.push(lt)
  }
  const tv = timelineView(board)
  if (tv.length > 0) {
    lines.push('')
    lines.push('时间轴（显式引用标注 + 说明，按开始时间排序）：')
    const tl = timelineText(board, ext)
    if (tl !== '') lines.push(tl)
  }
  return lines.join('\n')
}

/** Extension catalogue text for AI: categories + fields. */
export function extensionText(ext, { full = false } = {}) {
  const lines = []
  lines.push(`扩展 ${ext.id} · ${ext.name}` + (ext.description ? ` — ${ext.description}` : ''))
  if (ext.chain.length > 1) lines.push(`继承: ${ext.chain.join(' → ')}`)
  lines.push(`网格: ${fmt(ext.grid.cellWidth)}×${fmt(ext.grid.cellHeight)} px${ext.grid.originX || ext.grid.originY ? `，原点 (${ext.grid.originX},${ext.grid.originY})` : ''}（${ext.grid.label}）`)
  lines.push(`调色板: ${ext.palette.join(' ')}`)
  for (const c of ext.categories) {
    lines.push(`- 类别 ${c.id}（${c.name}） 默认形状=${c.defaultShape} 颜色=${c.color} 符号=${c.glyph}` + (c.role === 'timeline_region' ? ' 角色=timeline_region（区域类类别；时间轴成员由 board.timelines 显式引用）' : ''))
    if (c.description) lines.push(`  说明: ${c.description}`)
    if (c.fields.length > 0) {
      for (const f of c.fields) {
        let t = f.type
        if (f.type === 'select') t += ` [${(f.options ?? []).map(o => o.value).join(' | ')}]`
        let extra = `默认 ${JSON.stringify(f.default)}`
        if (f.required) extra += ' 必填'
        if (full && f.options) extra += ` 选项=${f.options.map(o => `${o.value}=${o.label}`).join(', ')}`
        lines.push(`  · ${f.key}（${f.label}）: ${t}, ${extra}`)
      }
    }
  }
  return lines.join('\n')
}

// ───────────────────────── exports ─────────────────────────

export function exportMarkdown(board, ext) {
  const lines = []
  lines.push(`# ${board.title}`)
  lines.push('')
  if (board.description) {
    lines.push(board.description)
    lines.push('')
  }
  lines.push(`- 标注板 id：\`${board.id}\``)
  lines.push(`- 画布：${fmt(board.canvas.width)} × ${fmt(board.canvas.height)} px（${board.canvas.background.type === 'image' ? `背景图 \`${board.canvas.background.src}\`` : '无背景图'}）`)
  lines.push(`- 扩展：\`${ext.id}\`（${ext.name}${ext.chain.length > 1 ? `；继承 ${ext.chain.join(' → ')}` : ''}）`)
  lines.push(`- 坐标：像素（原点左上、x 向右、y 向下）；格 = ${fmt(ext.grid.cellWidth)}×${fmt(ext.grid.cellHeight)} px`)
  lines.push(`- 更新时间：${board.meta?.updatedAt ?? ''}`)
  lines.push(`- 标注总数：${board.annotations.length}`)
  lines.push('')
  lines.push('## 标注类别定义')
  lines.push('')
  for (const c of ext.categories) {
    lines.push(`### ${c.name}（\`${c.id}\`）`)
    lines.push('')
    lines.push(`- 默认形状：${c.defaultShape}；颜色：\`${c.color}\`；符号：${c.glyph}`)
    if (c.description) lines.push(`- 说明：${c.description}`)
    if (c.fields.length > 0) {
      lines.push(`- 字段：${c.fields.map(f => {
        if (f.type === 'select') return `\`${f.key}\`（${f.label}）: 选项 ${(f.options ?? []).map(o => `\`${o.value}\`(${o.label})`).join(' / ')}`
        return `\`${f.key}\`（${f.label}）: ${f.type}`
      }).join('；')}`)
    }
    lines.push('')
  }
  lines.push('## 标注清单')
  lines.push('')
  if (board.annotations.length === 0) {
    lines.push('（还没有标注）')
    lines.push('')
  }
  for (const c of ext.categories) {
    const list = board.annotations.filter(a => a.category === c.id)
    if (list.length === 0) continue
    lines.push(`### ${c.name}（${c.id}，${list.length} 条）`)
    lines.push('')
    for (const ann of list) {
      lines.push(`#### ${ann.title || c.name} \`${ann.id}\``)
      lines.push('')
      lines.push(`- 形状：${describeShape(ann.shape, ext.grid)}`)
      if (ann.description) lines.push(`- 说明：${ann.description.replace(/\n/g, ' ')}`)
      if (ann.tags?.length) lines.push(`- 标签：${ann.tags.map(t => `\`${t}\``).join(' ')}`)
      lines.push(`- 图层：\`${ann.layer ?? ''}\` · 颜色：\`${ann.color}\``)
      if (ann.parentId) {
        const par = board.annotations.find(a => a.id === ann.parentId)
        lines.push(`- 所属父区域：${par?.title ?? ann.parentId} \`${ann.parentId}\`（子区域标注；坐标为地图全局像素）`)
      }
      const childAnns = board.annotations.filter(a => a.parentId === ann.id)
      if (childAnns.length > 0) lines.push(`- 子标注：${childAnns.length} 条（${childAnns.map(k => `${k.title || k.category} \`${k.id}\``).join('、')}）`)
      if (ann.offset) lines.push(`- 偏移方向指示：${offsetText(ann.offset, ext.grid)}`)
      for (const t of (Array.isArray(board.timelines) ? board.timelines : [])) {
        for (const it of (t.items ?? [])) {
          if (it.annotationId !== ann.id) continue
          lines.push(`- 时间轴引用：「${t.title}」\`${t.id}\` [${fmt(it.start)}s → ${fmt(num(it.start) + num(it.duration))}s]（${fmt(it.duration)}s）` + (it.external === true ? '（外部引用）' : '') + (it.note ? ` — 说明：${it.note.replace(/\n/g, ' ')}` : ''))
        }
      }
      for (const l of (Array.isArray(board.links) ? board.links : [])) {
        if (l.from !== ann.id && l.to !== ann.id) continue
        const otherId = l.from === ann.id ? l.to : l.from
        const other = board.annotations.find(a => a.id === otherId)
        const arrow = l.bidirectional ? '↔' : (l.from === ann.id ? '→' : '←')
        lines.push(`- 箭头连线：${arrow} 「${other?.title ?? otherId}」（语义：${l.label || '关联'}${l.bidirectional ? '，双向' : ''}${l.dashed ? '，虚线' : ''}${l.physical === false ? '，仅图谱' : ''}${Array.isArray(l.waypoints) && l.waypoints.length ? `，折点 ${l.waypoints.length}` : ''}）` + (l.description ? ` — ${l.description.replace(/\n/g, ' ')}` : ''))
      }
      const parts = []
      for (const f of c.fields) {
        const v = ann.props?.[f.key]
        if (v === undefined || v === '' || v === null) continue
        if (f.type === 'boolean') parts.push(`${f.label}：${v ? '是' : '否'}`)
        else if (f.type === 'select') {
          const opt = (f.options ?? []).find(o => o.value === String(v))
          parts.push(`${f.label}：${opt ? opt.label : v}（${v}）`)
        } else parts.push(`${f.label}：${String(v).replace(/\n/g, ' ')}`)
      }
      if (parts.length > 0) lines.push(`- 属性：${parts.join('；')}`)
      lines.push('')
    }
  }
  const known = new Set(ext.categories.map(c => c.id))
  const others = board.annotations.filter(a => !known.has(a.category))
  if (others.length > 0) {
    lines.push('### 其他类别')
    lines.push('')
    for (const ann of others) {
      lines.push(`- \`${ann.id}\` ${ann.title}（${ann.category}）：${describeShape(ann.shape, ext.grid)}${ann.description ? ` — ${ann.description.replace(/\n/g, ' ')}` : ''}`)
    }
    lines.push('')
  }
  const hLines = hierarchyLines(board)
  if (hLines !== '') {
    lines.push('## 区域层级（子区域标注）')
    lines.push('')
    lines.push(hLines)
    lines.push('')
  }
  const refsAll = Array.isArray(board.references) ? board.references : []
  if (refsAll.length > 0) {
    lines.push('## 引用标注板')
    lines.push('')
    for (const r of refsAll) {
      lines.push(`- **${r.project}** \`${r.id}\`` + (r.note ? ` — ${r.note.replace(/\n/g, ' ')}` : ''))
    }
    lines.push('')
  }
  const linksAll = Array.isArray(board.links) ? board.links : []
  if (linksAll.length > 0) {
    lines.push('## 箭头连线')
    lines.push('')
    for (const l of linksAll) {
      const fromAnn = board.annotations.find(a => a.id === l.from)
      const toAnn = board.annotations.find(a => a.id === l.to)
      const arrow = l.bidirectional ? '↔' : '→'
      const extra = `${l.physical === false ? '（仅图谱，无物理箭头）' : ''}${Array.isArray(l.waypoints) && l.waypoints.length > 0 ? `（折点 ${l.waypoints.length} 个）` : ''}`
      lines.push(`- **${fromAnn?.title ?? l.from}** \`${l.from}\` ${arrow} **${toAnn?.title ?? l.to}** \`${l.to}\` · 语义：${l.label || '关联'}${l.bidirectional ? '（双向）' : ''}${l.dashed ? '（虚线）' : ''}${extra} · 颜色：\`${l.color ?? '#ffd166'}\`` +
        (l.description ? ` — ${l.description.replace(/\n/g, ' ')}` : ''))
    }
    lines.push('')
  }
  const tv = timelineView(board)
  if (tv.length > 0) {
    lines.push('## 时间轴')
    lines.push('')
    for (const t of tv) {
      lines.push(`### ${t.title} \`${t.id}\``)
      lines.push('')
      lines.push(`- 引用标注：${t.count} 项；总时长：${fmt(t.end)}s` + (t.region ? `；关联区域：${t.region.title || t.region.id} \`${t.region.id}\`` : ''))
      if (t.description) lines.push(`- 说明：${t.description.replace(/\n/g, ' ')}`)
      lines.push('')
      if (t.timed.length === 0) {
        lines.push('（这条时间轴还没有引用任何标注）')
        lines.push('')
      }
      for (const ann of t.timed) {
        lines.push(`- \`[${fmt(ann.start)}s → ${fmt(ann.start + ann.duration)}s]\`（${fmt(ann.duration)}s）**${ann.title}** \`${ann.id}\`（${ann.category}）` +
          (ann.external === true ? '（外部引用）' : '') +
          (ann.timelineNote ? ` — 时间轴说明：${ann.timelineNote.replace(/\n/g, ' ')}` : '') +
          (ann.offset ? ` · 偏移：${offsetText(ann.offset, ext.grid)}` : ''))
      }
      lines.push('')
    }
  }
  return `${lines.join('\n')}\n`
}

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function exportSvg(board, ext) {
  const w = board.canvas.width
  const h = board.canvas.height
  const parts = []
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(w)}" height="${fmt(h)}" viewBox="0 0 ${fmt(w)} ${fmt(h)}">`)
  parts.push('<defs>')
  for (const c of ext.categories) {
    parts.push(`<marker id="pa-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="context-stroke"/></marker>`)
    break
  }
  parts.push('</defs>')
  if (board.canvas.background.type === 'image' && board.canvas.background.src !== '') {
    parts.push(`<image href="${escXml(board.canvas.background.src)}" x="0" y="0" width="${fmt(w)}" height="${fmt(h)}" preserveAspectRatio="none" opacity="${fmt(board.canvas.background.opacity ?? 1)}"/>`)
  } else {
    parts.push(`<rect x="0" y="0" width="${fmt(w)}" height="${fmt(h)}" fill="#0d1014"/>`)
  }
  const hiddenLayers = new Set(board.layers.filter(l => l.visible === false).map(l => l.id))
  const timelineRegionIds = new Set((Array.isArray(board.timelines) ? board.timelines : []).map(t => t.regionId).filter(id => typeof id === 'string' && id !== ''))
  for (const ann of board.annotations) {
    if (hiddenLayers.has(ann.layer)) continue
    const shape = ann.shape
    const color = ann.color || '#64b5f6'
    let svg = shapeToSvg(shape, color)
    parts.push(`<g data-annotation-id="${escXml(ann.id)}" data-category="${escXml(ann.category)}">${svg}`)
    // regions linked to a timeline get a dashed gold outline
    if (timelineRegionIds.has(ann.id) && isAreaShape(shape)) {
      const b = shapeBounds(shape)
      parts.push(`<rect x="${fmt(b.x - 8)}" y="${fmt(b.y - 8)}" width="${fmt(b.w + 16)}" height="${fmt(b.h + 16)}" fill="none" stroke="#ffd166" stroke-width="2.5" stroke-dasharray="12 8" opacity="0.9"/>`)
    }
    // offset-direction indicator: arrow from the annotation anchor
    if (ann.offset) {
      const anchor = shapeAnchor(shape)
      const oi = offsetInfo(ann.offset, ext.grid)
      const ex = anchor.x + oi.dx
      const ey = anchor.y + oi.dy
      parts.push(`<line x1="${fmt(anchor.x)}" y1="${fmt(anchor.y)}" x2="${fmt(ex)}" y2="${fmt(ey)}" stroke="${escXml(color)}" stroke-width="3.2" stroke-dasharray="9 5" marker-end="url(#pa-arrow)"/>`)
      parts.push(`<circle cx="${fmt(anchor.x)}" cy="${fmt(anchor.y)}" r="4.2" fill="#ffffff" stroke="#0b0d10" stroke-width="1.6"/>`)
      const onote = oi.note !== '' ? (oi.note.length > 32 ? `${oi.note.slice(0, 32)}…` : oi.note) : ''
      let olabel = `↗ ${fmt(oi.distance)}px` + (oi.gridDistance > 0 ? ` (${fmt(oi.gridDistance)}格)` : '') + ` · ${oi.dir} ${fmt(oi.angle)}°`
      if (onote !== '') olabel = `${onote} · ${olabel}`
      const oboxW = Math.max(40, olabel.length * 12 + 12)
      const ox = Math.max(4, Math.min(w - oboxW - 4, ex + 8))
      const oy = Math.max(16, Math.min(h - 8, ey - 8))
      parts.push(`<g><title>${escXml(offsetText(ann.offset, ext.grid))}</title>`)
      parts.push(`<rect x="${fmt(ox - 4)}" y="${fmt(oy - 13)}" width="${fmt(oboxW)}" height="18" rx="3" fill="#0b0d10" opacity="0.82"/>`)
      parts.push(`<text x="${fmt(ox)}" y="${fmt(oy)}" font-family="sans-serif" font-size="12" fill="#ffd166">${escXml(olabel)}</text></g>`)
    }
    // title label with a dark plate for legibility
    const lp = shapeLabelPos(shape)
    let label = ann.title || ext.categoriesById?.[ann.category]?.name || ann.category
    if (timelineRegionIds.has(ann.id)) label = `⏱ ${label}`
    const esc = escXml(label)
    const approx = Math.max(24, label.length * 13 + 12)
    parts.push(`<rect x="${fmt(lp.x - 4)}" y="${fmt(lp.y - 14)}" width="${fmt(approx)}" height="18" rx="3" fill="#0b0d10" opacity="0.78"/>`)
    parts.push(`<text x="${fmt(lp.x)}" y="${fmt(lp.y)}" font-family="sans-serif" font-size="12" fill="${escXml(timelineRegionIds.has(ann.id) ? '#ffd166' : color)}">${esc}</text>`)
    parts.push('</g>')
  }
  // physical arrow links: straight segments through optional waypoints (non-physical links live only in the graph page)
  const annById = new Map(board.annotations.map(a => [a.id, a]))
  for (const link of (Array.isArray(board.links) ? board.links : [])) {
    if (link.physical === false) continue
    const fromAnn = annById.get(link.from)
    const toAnn = annById.get(link.to)
    if (!fromAnn || !toAnn) continue
    if (hiddenLayers.has(fromAnn.layer) || hiddenLayers.has(toAnn.layer)) continue
    const p0 = shapeAnchor(fromAnn.shape)
    const p2 = shapeAnchor(toAnn.shape)
    const pts = [p0]
    for (const w of (Array.isArray(link.waypoints) ? link.waypoints : [])) pts.push({ x: num(w.x, 0), y: num(w.y, 0) })
    pts.push(p2)
    const color = normalizeColor(link.color, '#ffd166')
    parts.push(`<g data-link-id="${escXml(link.id)}">`)
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${fmt(p.x)} ${fmt(p.y)}`).join(' ')
    parts.push(`<path d="${d}" fill="none" stroke="${escXml(color)}" stroke-width="3" stroke-linejoin="round"${link.dashed ? ' stroke-dasharray="9 6"' : ''} marker-end="url(#pa-arrow)"${link.bidirectional ? ' marker-start="url(#pa-arrow)"' : ''}/>`)
    for (const w of (Array.isArray(link.waypoints) ? link.waypoints : [])) {
      parts.push(`<circle cx="${fmt(num(w.x, 0))}" cy="${fmt(num(w.y, 0))}" r="4" fill="#ffffff" stroke="${escXml(color)}" stroke-width="2"/>`)
    }
    // label at middle segment midpoint
    const midIdx = Math.floor((pts.length - 1) / 2)
    const a = pts[Math.max(0, Math.min(pts.length - 2, midIdx))]
    const b = pts[Math.min(pts.length - 1, Math.max(1, midIdx + 1))]
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const label = `${link.label || '关联'}${link.bidirectional ? ' ↔' : ''}`
    parts.push(`<rect x="${fmt(mx - 4)}" y="${fmt(my - 14)}" width="${fmt(Math.max(28, label.length * 13 + 12))}" height="18" rx="3" fill="#0b0d10" opacity="0.82"/>`)
    parts.push(`<text x="${fmt(mx)}" y="${fmt(my)}" font-family="sans-serif" font-size="12" fill="${escXml(color)}">${escXml(label)}</text>`)
    parts.push('</g>')
  }
  parts.push('</svg>')
  return `${parts.join('\n')}\n`
}
