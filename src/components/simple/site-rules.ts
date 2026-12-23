import { dump } from 'js-yaml'

import {
  enhanceProfiles,
  getProfiles,
  getRuntimeConfig,
  readProfileFile,
  saveProfileFile,
} from '@/services/cmds'
import { parseYamlSafe } from '@/utils/yaml'

export interface SiteRules {
  proxy: string[]
  direct: string[]
}

const STORAGE_KEY = 'simple-site-rules'
const MANAGED_KEY = 'simple-site-rules-managed'

export const loadSiteRules = (): SiteRules => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { proxy: [], direct: [] }
    const parsed = JSON.parse(raw) as Partial<SiteRules>
    return {
      proxy: Array.isArray(parsed.proxy) ? parsed.proxy : [],
      direct: Array.isArray(parsed.direct) ? parsed.direct : [],
    }
  } catch {
    return { proxy: [], direct: [] }
  }
}

export const storeSiteRules = (rules: SiteRules) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rules))
}

export const hasStoredSiteRules = () => localStorage.getItem(STORAGE_KEY) !== null

/**
 * 本地没有保存的列表时（比如换了数据目录），从当前订阅的规则增强文件里恢复。
 */
export const recoverSiteRules = async (): Promise<SiteRules | null> => {
  const profiles = await getProfiles()
  const current = profiles.items?.find((p) => p?.uid === profiles.current)
  const rulesUid = current?.option?.rules
  if (!rulesUid) return null
  const raw = await readProfileFile(rulesUid).catch(() => '')
  const parsed = (parseYamlSafe(raw ?? '') ?? {}) as SeqConfig
  const rules: SiteRules = { proxy: [], direct: [] }
  const managed: string[] = []
  for (const r of parsed.prepend ?? []) {
    if (typeof r !== 'string') continue
    const m = /^DOMAIN-SUFFIX,([^,]+),([^,]+)$/u.exec(r)
    if (!m) continue
    managed.push(r)
    if (m[2] === 'DIRECT') rules.direct.push(m[1])
    else rules.proxy.push(m[1])
  }
  if (!managed.length) return null
  storeSiteRules(rules)
  localStorage.setItem(MANAGED_KEY, JSON.stringify(managed))
  return rules
}

const loadManaged = (): string[] => {
  try {
    const raw = localStorage.getItem(MANAGED_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}

/**
 * 把用户粘贴的内容（网址或域名）提取成主域名。
 * https://www.github.com/a/b -> github.com
 */
export const normalizeDomain = (input: string): string | null => {
  let value = input.trim().toLowerCase()
  if (!value) return null
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//u, '')
  value = value.split(/[/?#]/u)[0] ?? ''
  value = value.replace(/^.*@/u, '')
  value = value.replace(/:\d+$/u, '')
  value = value.replace(/^\*\./u, '').replace(/^www\./u, '')
  value = value.replace(/\.$/u, '')
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/u.test(value)) return value
  return null
}

/** 找到订阅里的主代理组：第一个 select 类型的组。 */
const findProxyGroup = async (): Promise<string> => {
  const runtime = await getRuntimeConfig().catch(() => null)
  const groups = (runtime?.['proxy-groups'] ?? []) as {
    name: string
    type?: string
  }[]
  const select = groups.find((g) => g.type?.toLowerCase() === 'select')
  return select?.name ?? groups[0]?.name ?? 'PROXY'
}

interface SeqConfig {
  prepend?: (string | null)[]
  append?: (string | null)[]
  delete?: (string | null)[]
}

/**
 * 把用户的「走代理 / 直连」列表写进当前订阅的规则增强文件（prepend），
 * 排在订阅自带规则之前，然后重新生成配置并让内核生效。
 */
export const applySiteRules = async (rules: SiteRules): Promise<void> => {
  const profiles = await getProfiles()
  const current = profiles.items?.find((p) => p?.uid === profiles.current)
  const rulesUid = current?.option?.rules
  if (!rulesUid) {
    throw new Error('当前订阅不支持自定义规则，请先导入一个订阅')
  }

  const group = await findProxyGroup()
  const newRules = [
    ...rules.direct.map((d) => `DOMAIN-SUFFIX,${d},DIRECT`),
    ...rules.proxy.map((d) => `DOMAIN-SUFFIX,${d},${group}`),
  ]

  const managed = new Set(loadManaged())
  const raw = await readProfileFile(rulesUid).catch(() => '')
  const parsed = (parseYamlSafe(raw ?? '') ?? {}) as SeqConfig
  const keptPrepend = (parsed.prepend ?? []).filter(
    (r): r is string => typeof r === 'string' && !managed.has(r),
  )

  const next = {
    prepend: [...newRules, ...keptPrepend],
    append: (parsed.append ?? []).filter((r) => r !== null),
    delete: (parsed.delete ?? []).filter((r) => r !== null),
  }

  const ok = await saveProfileFile(rulesUid, dump(next))
  if (!ok) throw new Error('规则保存失败')
  localStorage.setItem(MANAGED_KEY, JSON.stringify(newRules))
  await enhanceProfiles()
}
