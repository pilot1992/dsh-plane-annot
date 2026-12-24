/**
 * dsh-plane-annot, Host half.
 *
 *  - project store under rootDir (default D:/Documents/funs/plane-annot):
 *      <rootDir>/<project>/board.json + images/ + exports/ + extensions/
 *      <rootDir>/extensions/*.json  (shared user extensions)
 *  - same-origin web routes (/dsh-plane-annot/*) for the sidebar page "平面标注";
 *  - agent tool `plane_annot` (AI-readable read/write/export over the same store).
 *
 * The browser half (client.js) is loaded through dsh.client in package.json.
 * Only runs while DeepSeek Harness is running.
 *
 * @module dsh-plane-annot
 */
import path from 'node:path'
import { PlaneAnnotStore, resolveRootDir, packageRoot } from './lib/store.js'
import { createRoutes } from './lib/routes.js'
import { createTools } from './lib/tools.js'

/** Stable Cordis plugin name. */
export const name = 'plane-annot'

/**
 * Install the store, routes and tool.
 * @param {any} ctx - Host plugin context.
 * @param {any} rawConfig - the bundle row's config (optional rootDir).
 */
export function apply(ctx, rawConfig) {
  const config = rawConfig && typeof rawConfig === 'object' ? rawConfig : {}
  const logger = ctx.logger ?? console
  const rootDir = resolveRootDir(config)
  const store = new PlaneAnnotStore({
    rootDir,
    builtinExtDir: path.join(packageRoot(), 'extensions'),
    logger,
  })

  try {
    store.ensureRoot()
    logger?.info?.(`plane-annot: 标注板根目录 ${store.rootDir}`)
  } catch (error) {
    logger?.warn?.(`plane-annot: 初始化目录失败：${error instanceof Error ? error.message : String(error)}`)
  }

  ctx.inject(['webServer'], (webCtx) => {
    for (const route of createRoutes({ store, ctx })) {
      webCtx.effect(() => webCtx.webServer.register(route), `plane-annot: route ${route.path}`)
    }
  })

  ctx.inject(['tools'], (toolCtx) => {
    for (const tool of createTools({ store })) {
      toolCtx.effect(() => toolCtx.tools.register(tool), `plane-annot: tool ${tool.name}`)
    }
  })
}
