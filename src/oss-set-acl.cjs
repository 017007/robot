/**
 * 设置 OSS Bucket ACL 为公共读
 */
const OSS = require('ali-oss')

const client = new OSS({
  region: 'oss-cn-hangzhou',
  accessKeyId: process.env.OSS_AK_ID,
  accessKeySecret: process.env.OSS_AK_SECRET,
  bucket: 'bmjqr',
})

async function main() {
  // 方法1：尝试设置 Bucket ACL
  console.log('尝试设置 Bucket ACL 为 public-read...')
  try {
    await client.putBucketACL('bmjqr', 'public-read')
    console.log('✓ Bucket ACL 已设为 public-read')
    return
  } catch (err) {
    console.log('✗ 设置 Bucket ACL 失败:', err.message)
  }

  // 方法2：给每个文件单独设置 ACL
  console.log('\n尝试为每个文件设置 Object ACL...')
  try {
    const list = await client.listV2({ 'max-keys': 100 })
    for (const obj of list.objects || []) {
      await client.putACL(obj.name, 'public-read')
      console.log(`  ✓ ${obj.name} → public-read`)
    }
    console.log('✓ 所有文件已设为 public-read')
  } catch (err) {
    console.log('✗ 设置 Object ACL 也失败:', err.message)
    console.log('\n将尝试 Bucket Policy 方式...')

    // 方法3：通过 Bucket Policy 允许匿名读取
    try {
      const policy = {
        Version: '1',
        Statement: [{
          Effect: 'Allow',
          Action: ['oss:GetObject'],
          Principal: ['*'],
          Resource: ['acs:oss:*:*:bmjqr/*'],
        }],
      }
      await client.putBucketPolicy('bmjqr', JSON.stringify(policy))
      console.log('✓ Bucket Policy 已设置，允许公共读取')
    } catch (err2) {
      console.log('✗ Bucket Policy 也失败:', err2.message)
      console.log('\n请手动在阿里云控制台操作，或联系客服解除限制。')
    }
  }
}

main()
