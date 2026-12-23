import { AltRouteOutlined, DeleteOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import { useEffect, useRef, useState } from 'react'

import { EnhancedCard } from '@/components/home/enhanced-card'
import { useProfiles } from '@/hooks/use-profiles'
import { showNotice } from '@/services/notice-service'

import {
  applySiteRules,
  hasStoredSiteRules,
  recoverSiteRules,
  loadSiteRules,
  normalizeDomain,
  type SiteRules,
  storeSiteRules,
} from './site-rules'

type ListKey = keyof SiteRules

const TAB_LABEL: Record<ListKey, string> = {
  proxy: '走代理',
  direct: '不走代理',
}

export const SiteRulesCard = () => {
  const [rules, setRules] = useState<SiteRules>(() => loadSiteRules())
  const [tab, setTab] = useState<ListKey>('proxy')
  const [input, setInput] = useState('')
  const { profiles } = useProfiles()
  const lastProfileRef = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    if (hasStoredSiteRules()) return
    recoverSiteRules()
      .then((r) => r && setRules(r))
      .catch(console.error)
  }, [])

  // 切换订阅后，把用户规则重新写入新订阅
  const currentUid = profiles?.current
  useEffect(() => {
    const current = currentUid
    if (!current) return
    if (lastProfileRef.current === undefined) {
      lastProfileRef.current = current
      return
    }
    if (lastProfileRef.current !== current) {
      lastProfileRef.current = current
      const saved = loadSiteRules()
      if (saved.proxy.length || saved.direct.length) {
        applySiteRules(saved).catch(console.error)
      }
    }
  }, [currentUid])

  const save = useLockFn(async (next: SiteRules) => {
    setRules(next)
    storeSiteRules(next)
    try {
      await applySiteRules(next)
      showNotice.success('已生效')
    } catch (err) {
      showNotice.error(err)
    }
  })

  const handleAdd = () => {
    const domain = normalizeDomain(input)
    if (!domain) {
      showNotice.error('请输入正确的网址或域名，例如 github.com')
      return
    }
    const other: ListKey = tab === 'proxy' ? 'direct' : 'proxy'
    const next: SiteRules = {
      ...rules,
      [tab]: [domain, ...rules[tab].filter((d) => d !== domain)],
      [other]: rules[other].filter((d) => d !== domain),
    }
    setInput('')
    void save(next)
  }

  const handleRemove = (domain: string) => {
    void save({ ...rules, [tab]: rules[tab].filter((d) => d !== domain) })
  }

  const list = rules[tab]

  return (
    <EnhancedCard
      title="网站分流"
      icon={<AltRouteOutlined />}
      iconColor="success"
    >
      <Tabs
        value={tab}
        onChange={(_, v: ListKey) => setTab(v)}
        variant="fullWidth"
        sx={{ minHeight: 36, mb: 1 }}
      >
        {(['proxy', 'direct'] as ListKey[]).map((key) => (
          <Tab
            key={key}
            value={key}
            sx={{ minHeight: 36 }}
            label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {TAB_LABEL[key]}
                <Chip size="small" label={rules[key].length} />
              </Box>
            }
          />
        ))}
      </Tabs>

      <Box sx={{ display: 'flex', gap: 1 }}>
        <TextField
          size="small"
          fullWidth
          placeholder="粘贴网址或域名，例如 github.com"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd()
          }}
        />
        <Button variant="contained" onClick={handleAdd}>
          添加
        </Button>
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
        包含所有子域名，仅在「规则」模式下生效
      </Typography>

      {list.length === 0 ? (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ py: 2, textAlign: 'center' }}
        >
          还没有添加网站
        </Typography>
      ) : (
        <List dense sx={{ maxHeight: 220, overflow: 'auto' }}>
          {list.map((domain) => (
            <ListItem
              key={domain}
              secondaryAction={
                <IconButton
                  edge="end"
                  size="small"
                  onClick={() => handleRemove(domain)}
                >
                  <DeleteOutlined fontSize="small" />
                </IconButton>
              }
            >
              <ListItemText primary={domain} />
            </ListItem>
          ))}
        </List>
      )}
    </EnhancedCard>
  )
}
