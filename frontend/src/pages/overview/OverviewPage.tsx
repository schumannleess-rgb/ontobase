import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { useTranslation } from 'react-i18next'
import StatusBadge from '@/components/StatusBadge'

interface RecentOntology {
  id: string
  name: string
  domain: string
  status: string
  entity_count: number
  logic_count: number
  action_count: number
  updated_at: string
}

interface Stats {
  ontology_count: number
  entity_count: number
  logic_count: number
  action_count: number
  recent_ontologies: RecentOntology[]
  domain_counts: Record<string, number>
  status_counts: Record<string, number>
}

const DOMAIN_COLORS: Record<string, string> = {
  '供应链': 'bg-accent',
  '医疗': 'bg-success',
  '财务': 'bg-warning',
  '法律': 'bg-purple-500',
  '教育': 'bg-pink-500',
  '其他': 'bg-text-4',
}

export default function OverviewPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { data, isLoading } = useQuery<Stats>({
    queryKey: ['stats'],
    queryFn: () => apiClient.get('/overview/stats') as any,
  })

  const cards = [
    { key: 'ontology_count', label: t('overview.ontology_count'), icon: '🗂️' },
    { key: 'entity_count', label: t('overview.entity_count'), icon: '📦' },
    { key: 'logic_count', label: t('overview.logic_count'), icon: '⚖️' },
    { key: 'action_count', label: t('overview.action_count'), icon: '⚡' },
  ]

  if (isLoading) return <p className="text-text-4 p-6">{t('common.loading')}</p>

  const domainEntries = Object.entries(data?.domain_counts ?? {}).sort((a, b) => b[1] - a[1])
  const maxDomainCount = Math.max(...domainEntries.map(([, v]) => v), 1)
  const statusEntries = Object.entries(data?.status_counts ?? {})
  const totalOntologies = data?.ontology_count ?? 0
  const locale = i18n.language === 'zh' ? 'zh-CN' : 'en-US'

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-text-1">{t('overview.title')}</h2>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ key, label, icon }) => (
          <div key={key} className="bg-card rounded-xl border border-border p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-text-3 uppercase tracking-wide font-medium">{label}</p>
              <span className="text-xl">{icon}</span>
            </div>
            <p className="text-4xl font-bold text-text-1">{String(data?.[key as keyof Stats] ?? 0)}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent ontologies */}
        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold mb-4 text-text-1">{t('overview.recent_updated')}</h3>
          {(data?.recent_ontologies ?? []).length === 0 ? (
            <p className="text-text-4 text-sm py-6 text-center">{t('overview.empty')}</p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {(data?.recent_ontologies ?? []).map(o => (
                <div
                  key={o.id}
                  className="py-3 flex items-center gap-3 cursor-pointer hover:bg-hover -mx-2 px-2 rounded transition-colors"
                  onClick={() => navigate(`/ontologies/${o.id}`)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm truncate text-text-1">{o.name}</span>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="text-xs text-text-4 mt-0.5">{o.domain}</p>
                  </div>
                  <div className="flex gap-3 text-xs text-text-3 flex-shrink-0">
                    <span title={t('overview.entities_label')}>📦 {o.entity_count}</span>
                    <span title={t('overview.logic_label')}>⚖️ {o.logic_count}</span>
                    <span title={t('overview.actions_label')}>⚡ {o.action_count}</span>
                  </div>
                  <span className="text-xs text-text-4 flex-shrink-0 hidden sm:block">
                    {o.updated_at ? new Date(o.updated_at).toLocaleDateString(locale) : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-5">
          {/* Domain distribution */}
          <div className="bg-card rounded-xl border border-border p-5">
            <h3 className="font-semibold mb-4 text-text-1">{t('overview.domain_dist')}</h3>
            {domainEntries.length === 0 ? (
              <p className="text-text-4 text-sm text-center py-4">{t('overview.no_data')}</p>
            ) : (
              <div className="space-y-2.5">
                {domainEntries.map(([domain, count]) => (
                  <div key={domain}>
                    <div className="flex items-center justify-between text-xs text-text-2 mb-1">
                      <span>{domain}</span>
                      <span className="font-medium text-text-1">{count}</span>
                    </div>
                    <div className="w-full bg-border-subtle rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full ${DOMAIN_COLORS[domain] ?? 'bg-text-4'}`}
                        style={{ width: `${(count / maxDomainCount) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Status breakdown */}
          {totalOntologies > 0 && (
            <div className="bg-card rounded-xl border border-border p-5">
              <h3 className="font-semibold mb-4 text-text-1">{t('overview.ont_status')}</h3>
              <div className="space-y-2">
                {statusEntries.map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between text-sm">
                    <StatusBadge status={status} />
                    <span className="font-medium text-text-2">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
