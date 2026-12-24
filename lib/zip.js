/**
 * Minimal dependency-free ZIP reader/writer used for portable annotation bundles.
 * Supports STORE (0) and DEFLATE (8) entries, UTF-8 names, CRC32 verification,
 * Zip64 rejection and path-traversal protection. Node builtins only.
 *
 * @module dsh-plane-annot/zip
 */
import zlib from 'node:zlib'

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1)
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(buffer) {
  let c = 0xFFFFFFFF
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xFF] ^ (c >>> 8)
  return (c ^ 0xFFFFFFFF) >>> 0
}

/** Validate an archive entry name: relative, forward slashes, no traversal / absolute / control chars. */
export function safeEntryName(name) {
  if (typeof name !== 'string' || name.trim() === '') throw Object.assign(new Error('压缩包条目名为空'), { code: 'bad-zip' })
  const norm = name.replace(/\\/g, '/')
  if (norm.startsWith('/') || /^[A-Za-z]:/.test(norm)) throw Object.assign(new Error(`压缩包条目使用了绝对路径：${name}`), { code: 'bad-zip' })
  const parts = norm.split('/')
  for (const part of parts) {
    if (part === '..' || part === '.') throw Object.assign(new Error(`压缩包条目包含不安全路径：${name}`), { code: 'bad-zip' })
    if (part === '') throw Object.assign(new Error(`压缩包条目路径不合法：${name}`), { code: 'bad-zip' })
  }
  if (parts.some(p => /[\u0000-\u001f]/.test(p))) throw Object.assign(new Error(`压缩包条目包含控制字符：${name}`), { code: 'bad-zip' })
  return parts.join('/')
}

function dosDateTime(date) {
  const d = date instanceof Date ? date : new Date()
  const year = Math.max(1980, d.getFullYear())
  const time = ((d.getHours() & 0x1F) << 11) | ((d.getMinutes() & 0x3F) << 5) | ((d.getSeconds() >> 1) & 0x1F)
  const day = (((year - 1980) & 0x7F) << 9) | (((d.getMonth() + 1) & 0x0F) << 5) | (d.getDate() & 0x1F)
  return { time, day }
}

/**
 * Build a ZIP archive buffer.
 * @param {Array<{name: string, data: Buffer|string}>} entries
 * @param {{ compress?: boolean, date?: Date }} options
 * @returns {Buffer}
 */
export function createZip(entries, { compress = true, date = new Date() } = {}) {
  if (!Array.isArray(entries)) throw Object.assign(new Error('createZip 需要 entries 数组'), { code: 'bad-zip' })
  if (entries.length > 65000) throw Object.assign(new Error('文件数量过多（最多 65000 个）'), { code: 'bad-zip' })
  const { time, day } = dosDateTime(date)
  const seen = new Set()
  const localParts = []
  const centralParts = []
  let offset = 0
  for (const entry of entries) {
    const name = safeEntryName(entry?.name)
    if (seen.has(name)) throw Object.assign(new Error(`条目名重复：${name}`), { code: 'bad-zip' })
    seen.add(name)
    const raw = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data ?? '', 'utf8')
    if (raw.length > 0xFFFFFFF0) throw Object.assign(new Error(`条目过大：${name}`), { code: 'bad-zip' })
    let payload = raw
    let method = 0
    if (compress && raw.length > 64) {
      const deflated = zlib.deflateRawSync(raw, { level: 9 })
      if (deflated.length < raw.length) {
        payload = deflated
        method = 8
      }
    }
    const crc = crc32(raw)
    const nameBuf = Buffer.from(name, 'utf8')
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6) // UTF-8 names
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(time, 10)
    local.writeUInt16LE(day, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(payload.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    localParts.push(local, nameBuf, payload)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(method, 10)
    central.writeUInt16LE(time, 12)
    central.writeUInt16LE(day, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(payload.length, 20)
    central.writeUInt32LE(raw.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    centralParts.push(central, nameBuf)
    offset += local.length + nameBuf.length + payload.length
    if (offset > 0xFFFFFFF0) throw Object.assign(new Error('压缩包过大（不支持 Zip64）'), { code: 'bad-zip' })
  }
  const centralSize = centralParts.reduce((n, b) => n + b.length, 0)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralSize, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)
  return Buffer.concat([...localParts, ...centralParts, eocd])
}

/**
 * Read a ZIP archive into entry buffers (verified CRC).
 * @param {Buffer} buffer
 * @param {{ maxEntries?: number, maxTotalBytes?: number, maxEntryBytes?: number }} options
 * @returns {Array<{name: string, data: Buffer, size: number}>}
 */
export function readZip(buffer, { maxEntries = 5000, maxTotalBytes = 512 * 1024 * 1024, maxEntryBytes = 256 * 1024 * 1024 } = {}) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  if (buf.length < 22) throw Object.assign(new Error('不是有效的压缩包（文件太小）'), { code: 'bad-zip' })
  // locate End Of Central Directory (scan backwards, comment max 65535)
  let eocd = -1
  const scanStart = Math.max(0, buf.length - 65557)
  for (let i = buf.length - 22; i >= scanStart; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw Object.assign(new Error('不是有效的压缩包（找不到目录）'), { code: 'bad-zip' })
  const totalEntries = buf.readUInt16LE(eocd + 10)
  const cdSize = buf.readUInt32LE(eocd + 12)
  const cdOffset = buf.readUInt32LE(eocd + 16)
  if (totalEntries === 0xFFFF || cdSize === 0xFFFFFFFF || cdOffset === 0xFFFFFFFF) {
    throw Object.assign(new Error('暂不支持 Zip64 压缩包，请用普通 zip 重新打包'), { code: 'bad-zip' })
  }
  if (totalEntries > maxEntries) throw Object.assign(new Error(`压缩包条目过多（${totalEntries}，上限 ${maxEntries}）`), { code: 'bad-zip' })
  if (cdOffset + cdSize > buf.length) throw Object.assign(new Error('压缩包目录损坏'), { code: 'bad-zip' })
  const entries = []
  let total = 0
  let pos = cdOffset
  for (let n = 0; n < totalEntries; n += 1) {
    if (pos + 46 > cdOffset + cdSize || buf.readUInt32LE(pos) !== 0x02014b50) {
      throw Object.assign(new Error('压缩包目录条目损坏'), { code: 'bad-zip' })
    }
    const flags = buf.readUInt16LE(pos + 8)
    const method = buf.readUInt16LE(pos + 10)
    const crc = buf.readUInt32LE(pos + 16)
    const compSize = buf.readUInt32LE(pos + 20)
    const uncompSize = buf.readUInt32LE(pos + 24)
    const nameLen = buf.readUInt16LE(pos + 28)
    const extraLen = buf.readUInt16LE(pos + 30)
    const commentLen = buf.readUInt16LE(pos + 32)
    const localOffset = buf.readUInt32LE(pos + 42)
    if (flags & 0x0001) throw Object.assign(new Error('不支持加密的压缩包'), { code: 'bad-zip' })
    if (compSize === 0xFFFFFFFF || uncompSize === 0xFFFFFFFF || localOffset === 0xFFFFFFFF) {
      throw Object.assign(new Error('暂不支持 Zip64 压缩包，请用普通 zip 重新打包'), { code: 'bad-zip' })
    }
    if (method !== 0 && method !== 8) throw Object.assign(new Error(`不支持的压缩方式：${method}`), { code: 'bad-zip' })
    const rawName = buf.subarray(pos + 46, pos + 46 + nameLen)
    const name = safeEntryName(rawName.toString(flags & 0x0800 ? 'utf8' : 'latin1'))
    const next = pos + 46 + nameLen + extraLen + commentLen
    if (next > cdOffset + cdSize) throw Object.assign(new Error('压缩包目录条目损坏'), { code: 'bad-zip' })
    pos = next
    if (uncompSize > maxEntryBytes) throw Object.assign(new Error(`条目过大：${name}`), { code: 'bad-zip' })
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw Object.assign(new Error(`压缩包条目损坏：${name}`), { code: 'bad-zip' })
    }
    const lNameLen = buf.readUInt16LE(localOffset + 26)
    const lExtraLen = buf.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + lNameLen + lExtraLen
    if (dataStart + compSize > buf.length) throw Object.assign(new Error(`压缩包条目数据越界：${name}`), { code: 'bad-zip' })
    const comp = buf.subarray(dataStart, dataStart + compSize)
    let data
    if (method === 8) {
      try {
        data = zlib.inflateRawSync(comp, { maxOutputLength: maxEntryBytes })
      } catch (error) {
        throw Object.assign(new Error(`解压失败：${name}（${error instanceof Error ? error.message : String(error)}）`), { code: 'bad-zip' })
      }
    } else {
      data = Buffer.from(comp)
    }
    if (data.length !== uncompSize) throw Object.assign(new Error(`条目大小不符：${name}`), { code: 'bad-zip' })
    if (crc32(data) !== crc) throw Object.assign(new Error(`CRC 校验失败：${name}`), { code: 'bad-zip' })
    total += data.length
    if (total > maxTotalBytes) throw Object.assign(new Error('压缩包解压后体积过大'), { code: 'bad-zip' })
    entries.push({ name, data, size: data.length })
  }
  return entries
}
