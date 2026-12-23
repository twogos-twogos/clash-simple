import { DnsOutlined, RouterOutlined } from '@mui/icons-material'
import { Button, Grid } from '@mui/material'
import { useNavigate } from 'react-router'

import { BasePage } from '@/components/base'
import { ClashModeCard } from '@/components/home/clash-mode-card'
import { CurrentProxyCard } from '@/components/home/current-proxy-card'
import { EnhancedCard } from '@/components/home/enhanced-card'
import { ProxyTunCard } from '@/components/home/proxy-tun-card'
import { SiteRulesCard } from '@/components/simple/site-rules-card'
import { SubscriptionCard } from '@/components/simple/subscription-card'

/**
 * 简洁首页：只保留普通用户常用的功能。
 * 连接开关 / 订阅 / 节点 / 模式 / 网站分流
 */
const SimplePage = () => {
  const navigate = useNavigate()
  return (
    <BasePage
      title="首页"
      contentStyle={{ padding: 2 }}
      header={
        <Button size="small" onClick={() => void navigate('/advanced')}>
          高级模式
        </Button>
      }
    >
      <Grid container spacing={1.5} columns={{ xs: 6, sm: 6, md: 12 }}>
        <Grid size={6}>
          <EnhancedCard title="连接" icon={<DnsOutlined />} iconColor="primary">
            <ProxyTunCard />
          </EnhancedCard>
        </Grid>
        <Grid size={6}>
          <EnhancedCard
            title="代理模式"
            icon={<RouterOutlined />}
            iconColor="info"
          >
            <ClashModeCard />
          </EnhancedCard>
        </Grid>
        <Grid size={6}>
          <SubscriptionCard />
        </Grid>
        <Grid size={6}>
          <CurrentProxyCard />
        </Grid>
        <Grid size={12}>
          <SiteRulesCard />
        </Grid>
      </Grid>
    </BasePage>
  )
}

export default SimplePage
