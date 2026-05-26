const OSS = require('ali-oss')

const client = new OSS({
  region: 'oss-cn-hangzhou',
  accessKeyId: process.env.OSS_AK_ID,
  accessKeySecret: process.env.OSS_AK_SECRET,
  bucket: 'bmjqr',
})

async function main() {
  const policy = {
    Version: '1',
    Statement: [{
      Effect: 'Allow',
      Action: ['oss:GetObject'],
      Principal: ['*'],
      Resource: ['acs:oss:*:*:bmjqr/*'],
    }],
  }

  console.log('设置 Bucket Policy（对象方式）...')
  try {
    await client.putBucketPolicy('bmjqr', policy)
    console.log('✓ Bucket Policy 设置成功！')
    
    // 验证
    console.log('\n验证访问...')
    const url = client.generateObjectUrl('index.html')
    console.log('访问地址:', url)
  } catch (err) {
    console.log('✗ 失败:', err.code, '-', err.message)

    // 如果 policy 也不行，尝试用签名 URL 的方式
    console.log('\n生成签名访问 URL（有效期365天）...')
    try {
      const url = await client.signatureUrl('index.html', { expires: 365 * 24 * 3600 })
      console.log('签名URL:', url)
    } catch (e2) {
      console.log('签名URL也失败:', e2.message)
    }
  }
}

main()
