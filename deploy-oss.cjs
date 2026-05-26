/**
 * 阿里云 OSS 部署脚本
 * 修复：Content-Disposition 强制下载 + SPA 路由支持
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
  console.log('=== 步骤 1: 上传文件到阿里云 OSS ===')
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

    const cacheControl = ext === '.html'
      ? 'no-cache, no-store, must-revalidate'
      : 'public, max-age=31536000, immutable'

    try {
      await client.put(file.ossKey, file.localPath, {
        headers: {
          'Content-Type': mime,
          // 【修复核心】强制 inline 展示，不当作附件下载
          'Content-Disposition': 'inline',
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

  console.log(`\n上传结果: 成功 ${success}, 失败 ${failed}`)

  // 设置静态网站托管（支持 SPA 路由）
  console.log('\n=== 步骤 2: 配置 OSS 静态网站托管（SPA 路由支持） ===')
  try {
    // OSS SDK 没有直接设置静态托管的 API，需要用 REST API
    // 使用 bucket 的网站配置
    const https = require('https')
    const crypto = require('crypto')

    const AK_ID = process.env.OSS_AK_ID
    const AK_SECRET = process.env.OSS_AK_SECRET
    const REGION = 'oss-cn-hangzhou'
    const BUCKET = 'bmjqr'

    const date = new Date().toUTCString()
    const resource = `/${BUCKET}/?website`
    const host = `${BUCKET}.${REGION}.aliyuncs.com`

    // 网站配置 XML（index + error 都指向 index.html 支持 SPA）
    const configXml = `<?xml version="1.0" encoding="UTF-8"?>
<WebsiteConfiguration>
  <IndexDocument>
    <Suffix>index.html</Suffix>
  </IndexDocument>
  <ErrorDocument>
    <Key>index.html</Key>
  </ErrorDocument>
</WebsiteConfiguration>`

    const contentMd5 = crypto.createHash('md5').update(configXml).digest('base64')
    const contentType = 'application/xml'
    const stringToSign = `PUT\n${contentMd5}\n${contentType}\n${date}\n${resource}`
    const signature = crypto.createHmac('sha1', AK_SECRET).update(stringToSign).digest('base64')

    await new Promise((resolve, reject) => {
      const req = https.request({
        hostname: host,
        port: 443,
        path: '/?website',
        method: 'PUT',
        headers: {
          'Date': date,
          'Content-Type': contentType,
          'Content-MD5': contentMd5,
          'Content-Length': Buffer.byteLength(configXml),
          'Authorization': `OSS ${AK_ID}:${signature}`,
        },
      }, (res) => {
        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => {
          if (res.statusCode === 200) {
            console.log('  ✓ 静态网站托管配置成功')
            console.log('  ✓ SPA 路由现在支持所有子路径')
            resolve()
          } else {
            console.log(`  ⚠ HTTP ${res.statusCode}: ${data.slice(0, 200)}`)
            console.log('  ⚠ 静态网站托管配置可能需要手动在阿里云控制台设置')
            resolve()
          }
        })
      })
      req.on('error', reject)
      req.write(configXml)
      req.end()
    })
  } catch (err) {
    console.log(`  ⚠ 配置静态托管失败: ${err.message}`)
    console.log('  ⚠ 请手动在阿里云 OSS 控制台开启静态网站托管')
    console.log('     设置: 首页 index.html, 错误页 index.html')
  }

  console.log('\n=== 部署完成 ===')
  console.log(`访问地址: https://${client.options.bucket}.${client.options.region}.aliyuncs.com/index.html`)
  console.log(`简化地址: https://${client.options.bucket}.${client.options.region}.aliyuncs.com/`)
}

deploy().catch(err => {
  console.error('部署失败:', err.message)
  process.exit(1)
})
