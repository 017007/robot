/**
 * 阿里云 OSS 部署脚本
 * 将 dist/ 目录上传到 OSS Bucket
 */
const OSS = require('ali-oss')
const fs = require('fs')
const path = require('path')

const client = new OSS({
  region: 'oss-cn-hangzhou',
  accessKeyId: process.env.OSS_AK_ID,
  accessKeySecret: process.env.OSS_AK_SECRET,
  bucket: 'bmjqr',
})

const DIST_DIR = path.join(__dirname, 'dist')

// MIME 类型映射
const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

function getAllFiles(dir, prefix = '') {
  const files = []
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    const ossKey = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      files.push(...getAllFiles(fullPath, ossKey))
    } else {
      files.push({ localPath: fullPath, ossKey })
    }
  }
  return files
}

async function deploy() {
  console.log('=== 开始上传到阿里云 OSS ===')
  console.log(`Bucket: bmjqr`)
  console.log(`Region: oss-cn-hangzhou`)
  console.log()

  const files = getAllFiles(DIST_DIR)
  console.log(`共 ${files.length} 个文件需要上传\n`)

  let success = 0
  let failed = 0

  for (const file of files) {
    const ext = path.extname(file.localPath).toLowerCase()
    const mime = MIME_MAP[ext] || 'application/octet-stream'

    // 静态资源设置长缓存，HTML 不缓存
    const cacheControl = ext === '.html'
      ? 'no-cache, no-store, must-revalidate'
      : 'public, max-age=31536000, immutable'

    try {
      await client.put(file.ossKey, file.localPath, {
        headers: {
          'Content-Type': mime,
          'Cache-Control': cacheControl,
        },
      })
      console.log(`  ✓ ${file.ossKey}`)
      success++
    } catch (err) {
      console.error(`  ✗ ${file.ossKey} - ${err.message}`)
      failed++
    }
  }

  console.log(`\n=== 上传完成 ===`)
  console.log(`成功: ${success}, 失败: ${failed}`)
  console.log(`\nOSS 访问地址: https://bmjqr.oss-cn-hangzhou.aliyuncs.com/index.html`)
}

deploy().catch(err => {
  console.error('部署失败:', err.message)
  process.exit(1)
})
