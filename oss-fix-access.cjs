/**
 * 直接调用 OSS REST API 解除账号级别"阻止公共访问"
 * API: DELETE /?publicAccessBlock
 */
const crypto = require('crypto')
const https = require('https')

const AK_ID = process.env.OSS_AK_ID
const AK_SECRET = process.env.OSS_AK_SECRET
const REGION = 'oss-cn-hangzhou'

function ossSign(method, resource, headers) {
  const date = headers['Date'] || headers['date']
  const contentMd5 = headers['Content-MD5'] || ''
  const contentType = headers['Content-Type'] || ''
  
  // 收集 x-oss- 开头的 header
  const ossHeaders = Object.keys(headers)
    .filter(k => k.toLowerCase().startsWith('x-oss-'))
    .sort()
    .map(k => `${k.toLowerCase()}:${headers[k]}`)
    .join('\n')
  
  const stringToSign = [
    method,
    contentMd5,
    contentType,
    date,
    ossHeaders ? ossHeaders + '\n' + resource : resource,
  ].join('\n')

  const signature = crypto.createHmac('sha1', AK_SECRET).update(stringToSign).digest('base64')
  return `OSS ${AK_ID}:${signature}`
}

function request(method, host, path, resource) {
  return new Promise((resolve, reject) => {
    const date = new Date().toUTCString()
    const headers = {
      'Date': date,
      'Host': host,
    }
    headers['Authorization'] = ossSign(method, resource, headers)

    const req = https.request({
      hostname: host,
      port: 443,
      path: path,
      method: method,
      headers: headers,
    }, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => resolve({ status: res.statusCode, body: data }))
    })
    req.on('error', reject)
    req.end()
  })
}

async function main() {
  const host = `${REGION}.aliyuncs.com`

  // 1. 查询账号级别阻止公共访问状态
  console.log('1. 查询账号级别阻止公共访问...')
  let res = await request('GET', host, '/?publicAccessBlock', '/?publicAccessBlock')
  console.log(`   HTTP ${res.status}:`, res.body.substring(0, 200))

  // 2. 删除账号级别阻止公共访问
  console.log('\n2. 删除账号级别阻止公共访问...')
  res = await request('DELETE', host, '/?publicAccessBlock', '/?publicAccessBlock')
  console.log(`   HTTP ${res.status}:`, res.body.substring(0, 200))

  if (res.status === 204 || res.status === 200) {
    console.log('   ✓ 账号级别阻止公共访问已关闭！')
  }

  // 3. 删除 Bucket 级别阻止公共访问
  console.log('\n3. 删除 Bucket 级别阻止公共访问...')
  const bucketHost = `bmjqr.${REGION}.aliyuncs.com`
  res = await request('DELETE', bucketHost, '/?publicAccessBlock', '/bmjqr/?publicAccessBlock')
  console.log(`   HTTP ${res.status}:`, res.body.substring(0, 200))

  if (res.status === 204 || res.status === 200) {
    console.log('   ✓ Bucket 级别阻止公共访问已关闭！')
  }

  // 4. 等待生效
  console.log('\n4. 等待 3 秒...')
  await new Promise(r => setTimeout(r, 3000))

  // 5. 设置 Bucket ACL 为公共读
  console.log('\n5. 设置 Bucket ACL 为公共读...')
  const aclHeaders = {
    'Date': new Date().toUTCString(),
    'Host': bucketHost,
    'x-oss-acl': 'public-read',
  }
  aclHeaders['Authorization'] = ossSign('PUT', '/bmjqr/?acl', aclHeaders)

  const aclRes = await new Promise((resolve, reject) => {
    const req = https.request({
      hostname: bucketHost,
      port: 443,
      path: '/?acl',
      method: 'PUT',
      headers: aclHeaders,
    }, (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => resolve({ status: res.statusCode, body: data }))
    })
    req.on('error', reject)
    req.end()
  })
  console.log(`   HTTP ${aclRes.status}:`, aclRes.body.substring(0, 200))
  
  if (aclRes.status === 200) {
    console.log('   ✓ Bucket ACL 已设为 public-read！')
    console.log('\n=== 完成！请访问: https://bmjqr.oss-cn-hangzhou.aliyuncs.com/index.html ===')
  }
}

main().catch(e => console.error('Error:', e))
