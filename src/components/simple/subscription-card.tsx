import { CloudDownloadOutlined } from '@mui/icons-material'
import { Box, Button, TextField, Typography } from '@mui/material'
import { useLockFn } from 'ahooks'
import { useState } from 'react'

import { EnhancedCard } from '@/components/home/enhanced-card'
import { HomeProfileCard } from '@/components/home/home-profile-card'
import { useProfiles } from '@/hooks/use-profiles'
import {
  getProfiles,
  importProfile,
  patchProfilesConfig,
} from '@/services/cmds'
import { showNotice } from '@/services/notice-service'

const isRemote = (p: IProfileItem | null | undefined) =>
  !!p && (p.type === 'remote' || p.type === 'local')

/** 订阅：粘贴链接一键导入并切换；已有订阅时显示当前订阅卡片。 */
export const SubscriptionCard = () => {
  const { current, mutateProfiles } = useProfiles()
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)

  const handleImport = useLockFn(async () => {
    const link = url.trim()
    if (!/^https?:\/\//iu.test(link)) {
      showNotice.error('请粘贴以 http:// 或 https:// 开头的订阅链接')
      return
    }
    setLoading(true)
    try {
      const before = new Set(
        ((await getProfiles()).items ?? []).map((p) => p?.uid),
      )
      try {
        await importProfile(link)
      } catch {
        // 订阅地址被墙时，借用已有代理再试一次
        await importProfile(link, { with_proxy: false, self_proxy: true })
      }
      const after = await getProfiles()
      const added = (after.items ?? []).find(
        (p) => p && !before.has(p.uid) && isRemote(p),
      )
      if (added?.uid) {
        await patchProfilesConfig({ current: added.uid })
      }
      await mutateProfiles()
      setUrl('')
      showNotice.success('订阅导入成功')
    } catch (err) {
      showNotice.error(err)
    } finally {
      setLoading(false)
    }
  })

  const importBox = (
    <Box sx={{ display: 'flex', gap: 1 }}>
      <TextField
        size="small"
        fullWidth
        placeholder="粘贴订阅链接"
        value={url}
        disabled={loading}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void handleImport()
        }}
      />
      <Button variant="contained" disabled={loading} onClick={handleImport}>
        {loading ? '导入中' : '导入'}
      </Button>
    </Box>
  )

  if (current && isRemote(current)) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <HomeProfileCard current={current} onProfileUpdated={mutateProfiles} />
        <EnhancedCard
          title="更换订阅"
          icon={<CloudDownloadOutlined />}
          iconColor="primary"
        >
          {importBox}
        </EnhancedCard>
      </Box>
    )
  }

  return (
    <EnhancedCard
      title="添加订阅"
      icon={<CloudDownloadOutlined />}
      iconColor="primary"
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        把机场给你的订阅链接粘贴到这里，导入后就能连接。
      </Typography>
      {importBox}
    </EnhancedCard>
  )
}
