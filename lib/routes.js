/**
 * Same-origin routes used by the "平面标注" sidebar page:
 *   GET  /dsh-plane-annot/meta
 *   GET  /dsh-plane-annot/projects
 *   POST /dsh-plane-annot/projects/create        {project,title,description,width,height,extension}
 *   GET  /dsh-plane-annot/board?project=...
 *   POST /dsh-plane-annot/board/save             {project, board}
 *   POST /dsh-plane-annot/background             {project, filename, dataUrl, fitCanvas?, opacity?}
 *   GET  /dsh-plane-annot/file?project=...&path=images/...
 *   GET  /dsh-plane-annot/extensions?project=...
 *   POST /dsh-plane-annot/extensions/add         {project?, extensionDef}
 *   GET  /dsh-plane-annot/export?project=...&format=svg|markdown|json|summary
 *   POST /dsh-plane-annot/export                 {project, format}
 *   GET  /dsh-plane-annot/bundle/export?project=...   (application/zip bundle download)
 *   POST /dsh-plane-annot/bundle/import               {dataBase64, filename?, project?, overwrite?}
 *
 * Requests are checked with connection.requestRejection, the Host's authority on
 * origin and cookie trust, like other management pages.
 */
import fs from 'node:fs'
import path from 'node:path'
import { normalizeBoard, extensionText } from './schema.js'
import { exportBundleBuffer, importBundleBuffer } from './bundle.js'

export const ROUTE_PREFIX = '/dsh-plane-annot'
const MAX_BODY_BYTES = 8 * 1024 * 1024
const MAX_UPLOAD_BYTES = 64 * 1024 * 1024
const MAX_BUNDLE_UPLOAD = 256 * 1024 * 1024

const CONTENT_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

function rejectionOf(ctx, request) {
  try {
    const connection = ctx.get('connection')
    if (connection === undefined || typeof connection.requestRejection !== 'function') return 503
    return connection.requestRejection(request)
  } catch {
    return 503
  }
}

function sendJson(response, status, value) {
  response.statusCode = status
  response.setHeader('content-type', 'application/json; charset=utf-8')
  response.setHeader('cache-control', 'no-store')
  response.setHeader('x-content-type-options', 'nosniff')
  response.end(`${JSON.stringify(value)}\n`)
}

function methodNotAllowed(response, allowed) {
  response.statusCode = 405
  response.setHeader('allow', allowed.join(', '))
  response.setHeader('content-type', 'text/plain; charset=utf-8')
  response.end(`只接受 ${allowed.join(' / ')}。`)
}

async function readBody(request, limit) {
  const chunks = []
  let bytes = 0
  await new Promise((resolve, reject) => {
    request.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > limit) {
        reject(Object.assign(new Error('请求体过大。'), { code: 'body-too-large' }))
        request.destroy?.()
        return
      }
      chunks.push(chunk)
    })
    request.on('end', resolve)
    request.on('error', reject)
    request.on('aborted', () => reject(Object.assign(new Error('请求被中断。'), { code: 'aborted' })))
  })
  return Buffer.concat(chunks)
}

async function readJsonBody(request, limit = MAX_BODY_BYTES) {
  const buf = await readBody(request, limit)
  const text = buf.toString('utf8').trim()
  if (text === '') return {}
  try {
    const parsed = JSON.parse(text)
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : {}
  } catch {
    throw Object.assign(new Error('请求体不是合法的 JSON。'), { code: 'bad-json' })
  }
}

function queryOf(request) {
  try {
    return new URL(request.url ?? '/', 'http://localhost').searchParams
  } catch {
    return new URLSearchParams()
  }
}

export function createRoutes({ store, ctx }) {
  function handle(methods, work, { bodyLimit = MAX_BODY_BYTES } = {}) {
    return (request, response) => {
      const rejected = rejectionOf(ctx, request)
      if (rejected !== undefined) {
        response.statusCode = rejected
        response.end()
        return
      }
      if (!methods.includes(request.method)) {
        methodNotAllowed(response, methods)
        return
      }
      Promise.resolve()
        .then(() => work(request, response))
        .catch((error) => {
          if (error?.code === 'body-too-large') {
            sendJson(response, 413, { ok: false, code: 'body-too-large', error: '请求体过大。' })
            return
          }
          if (error?.code === 'bad-json') {
            sendJson(response, 400, { ok: false, code: 'bad-json', error: '请求体不是合法的 JSON。' })
            return
          }
          if (error?.code === 'bad-project' || error?.code === 'bad-path') {
            sendJson(response, 400, { ok: false, error: error.message })
            return
          }
          if (error?.code === 'no-project') {
            sendJson(response, 404, { ok: false, error: error.message })
            return
          }
          sendJson(response, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
        })
    }
  }

  function boardPayload(project) {
    const board = store.loadBoard(project)
    const extInfo = store.extensionForBoard(project, board)
    return {
      ok: true,
      project,
      board,
      extension: {
        id: extInfo.merged.id,
        name: extInfo.merged.name,
        description: extInfo.merged.description,
        chain: extInfo.merged.chain,
        grid: extInfo.merged.grid,
        palette: extInfo.merged.palette,
        categories: extInfo.merged.categories,
        errors: extInfo.errors,
      },
      extensions: extInfo.available,
    }
  }

  return [
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/meta`,
      handler: handle(['GET', 'HEAD'], async (request, response) => {
        const value = { ok: true, rootDir: store.rootDir, routePrefix: ROUTE_PREFIX }
        sendJson(response, 200, value)
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/projects`,
      handler: handle(['GET', 'HEAD'], async (request, response) => {
        sendJson(response, 200, { ok: true, rootDir: store.rootDir, projects: store.listProjects() })
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/projects/create`,
      handler: handle(['POST'], async (request, response) => {
        const body = await readJsonBody(request)
        const r = store.createProject({
          project: typeof body.project === 'string' ? body.project.trim() : '',
          title: typeof body.title === 'string' ? body.title : '',
          description: typeof body.description === 'string' ? body.description : '',
          width: typeof body.width === 'number' ? body.width : undefined,
          height: typeof body.height === 'number' ? body.height : undefined,
          extension: typeof body.extension === 'string' && body.extension !== '' ? body.extension : 'generic',
        })
        if (!r.ok) {
          sendJson(response, 400, { ok: false, error: r.error })
          return
        }
        sendJson(response, 200, boardPayload(r.board.id))
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/board`,
      handler: handle(['GET', 'HEAD'], async (request, response) => {
        const project = queryOf(request).get('project') ?? ''
        if (project === '') {
          sendJson(response, 400, { ok: false, error: '缺少 project 参数' })
          return
        }
        sendJson(response, 200, boardPayload(project))
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/board/save`,
      handler: handle(['POST'], async (request, response) => {
        const body = await readJsonBody(request)
        const project = typeof body.project === 'string' ? body.project.trim() : ''
        if (project === '') {
          sendJson(response, 400, { ok: false, error: '缺少 project' })
          return
        }
        if (!store.hasProject(project)) {
          sendJson(response, 404, { ok: false, error: `项目不存在：${project}` })
          return
        }
        const current = store.loadBoard(project)
        if (body.force !== true && body.baseRevision !== undefined && Number(body.baseRevision) !== current.meta.revision) {
          sendJson(response, 409, {
            ok: false,
            code: 'conflict',
            error: `标注板已被其他方式修改（磁盘 revision ${current.meta.revision}，本次基于 ${body.baseRevision}）`,
            revision: current.meta.revision,
          })
          return
        }
        const checked = store.normalizeBoardAnnotations(project, body.board)
        if (!checked.ok) {
          sendJson(response, 400, { ok: false, code: 'invalid', error: `校验失败：${checked.errors.join('；')}`, errors: checked.errors })
          return
        }
        const incoming = checked.board
        incoming.id = project
        const saved = store.saveBoard(project, incoming)
        sendJson(response, 200, { ok: true, board: saved, revision: saved.meta.revision, savedAt: saved.meta.updatedAt })
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/background`,
      handler: handle(['POST'], async (request, response) => {
        const body = await readJsonBody(request, MAX_UPLOAD_BYTES)
        const project = typeof body.project === 'string' ? body.project.trim() : ''
        if (project === '') {
          sendJson(response, 400, { ok: false, error: '缺少 project' })
          return
        }
        if (!store.hasProject(project)) {
          sendJson(response, 404, { ok: false, error: `项目不存在：${project}` })
          return
        }
        const r = store.setBackgroundFromBase64(project, typeof body.filename === 'string' ? body.filename : 'background.png', typeof body.dataUrl === 'string' ? body.dataUrl : '', {
          fitCanvas: body.fitCanvas !== false,
          opacity: typeof body.opacity === 'number' ? body.opacity : null,
        })
        if (!r.ok) {
          sendJson(response, 400, { ok: false, error: r.error })
          return
        }
        sendJson(response, 200, { ok: true, image: r.image, ...boardPayload(project) })
      }, { bodyLimit: MAX_UPLOAD_BYTES }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/file`,
      handler: handle(['GET', 'HEAD'], async (request, response) => {
        const q = queryOf(request)
        const project = q.get('project') ?? ''
        const rel = q.get('path') ?? ''
        if (project === '' || rel === '') {
          sendJson(response, 400, { ok: false, error: '缺少 project 或 path' })
          return
        }
        let full
        try {
          full = store.filePath(project, rel)
        } catch (error) {
          sendJson(response, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
          return
        }
        if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
          sendJson(response, 404, { ok: false, error: '文件不存在' })
          return
        }
        const ext = path.extname(full).toLowerCase()
        const type = CONTENT_TYPES[ext] ?? 'application/octet-stream'
        response.statusCode = 200
        response.setHeader('content-type', type)
        response.setHeader('cache-control', 'no-store')
        response.setHeader('x-content-type-options', 'nosniff')
        if (request.method === 'HEAD') {
          response.end()
          return
        }
        response.end(fs.readFileSync(full))
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/extensions`,
      handler: handle(['GET', 'HEAD'], async (request, response) => {
        const project = queryOf(request).get('project') ?? ''
        sendJson(response, 200, { ok: true, extensions: store.listExtensions(project === '' ? null : project) })
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/extensions/add`,
      handler: handle(['POST'], async (request, response) => {
        const body = await readJsonBody(request)
        const project = typeof body.project === 'string' && body.project.trim() !== '' ? body.project.trim() : null
        const r = store.addExtension(body.extensionDef && typeof body.extensionDef === 'object' ? body.extensionDef : body, { project })
        if (!r.ok) {
          sendJson(response, 400, { ok: false, errors: r.errors })
          return
        }
        sendJson(response, 200, { ok: true, id: r.id, file: r.file, scope: r.scope })
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/bundle/export`,
      handler: handle(['GET', 'HEAD'], async (request, response) => {
        const project = queryOf(request).get('project') ?? ''
        if (project === '') {
          sendJson(response, 400, { ok: false, error: '缺少 project' })
          return
        }
        if (!store.hasProject(project)) {
          sendJson(response, 404, { ok: false, error: `项目不存在：${project}` })
          return
        }
        const r = exportBundleBuffer(store, project)
        if (!r.ok) {
          sendJson(response, 400, { ok: false, error: r.error ?? (r.errors ?? []).join('；') })
          return
        }
        const ascii = r.filename.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')
        response.statusCode = 200
        response.setHeader('content-type', 'application/zip')
        response.setHeader('content-length', String(r.buffer.length))
        response.setHeader('content-disposition', `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(r.filename)}`)
        response.setHeader('cache-control', 'no-store')
        response.setHeader('x-content-type-options', 'nosniff')
        response.setHeader('x-bundle-files', String(r.files.length))
        response.end(request.method === 'HEAD' ? undefined : r.buffer)
      }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/bundle/import`,
      handler: handle(['POST'], async (request, response) => {
        const body = await readJsonBody(request, MAX_BUNDLE_UPLOAD)
        let base64 = typeof body.dataBase64 === 'string' ? body.dataBase64 : ''
        if (base64 === '' && typeof body.dataUrl === 'string') {
          const m = /^data:[^;]*;base64,(.*)$/s.exec(body.dataUrl)
          base64 = m ? m[1] : ''
        }
        if (base64 === '') {
          sendJson(response, 400, { ok: false, error: '缺少 dataBase64（zip 文件的 base64）' })
          return
        }
        const buf = Buffer.from(base64, 'base64')
        if (buf.length === 0) {
          sendJson(response, 400, { ok: false, error: '压缩包为空或 base64 无效' })
          return
        }
        const r = importBundleBuffer(store, buf, {
          project: typeof body.project === 'string' && body.project.trim() !== '' ? body.project.trim() : null,
          overwrite: body.overwrite === true,
        })
        if (!r.ok) {
          sendJson(response, 400, { ok: false, code: 'invalid', error: (r.errors ?? []).join('；'), errors: r.errors ?? [] })
          return
        }
        sendJson(response, 200, {
          ok: true,
          project: r.project,
          stats: r.stats,
          warnings: r.warnings,
          manifest: r.manifest,
          ...boardPayload(r.project),
        })
      }, { bodyLimit: MAX_BUNDLE_UPLOAD }),
    },
    {
      kind: 'exact',
      path: `${ROUTE_PREFIX}/export`,
      handler: handle(['GET', 'HEAD', 'POST'], async (request, response) => {
        let project = ''
        let format = 'markdown'
        if (request.method === 'POST') {
          const body = await readJsonBody(request)
          project = typeof body.project === 'string' ? body.project.trim() : ''
          format = typeof body.format === 'string' ? body.format : 'markdown'
        } else {
          const q = queryOf(request)
          project = q.get('project') ?? ''
          format = q.get('format') ?? 'markdown'
        }
        if (project === '') {
          sendJson(response, 400, { ok: false, error: '缺少 project' })
          return
        }
        if (!store.hasProject(project)) {
          sendJson(response, 404, { ok: false, error: `项目不存在：${project}` })
          return
        }
        const r = store.exportBoard(project, format)
        if (!r.ok) {
          sendJson(response, 400, { ok: false, error: r.error })
          return
        }
        sendJson(response, 200, { ok: true, format: r.format, file: r.file, relPath: r.relPath, bytes: r.bytes })
      }),
    },
  ]
}

export { extensionText }
