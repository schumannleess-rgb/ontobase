import { useTranslation } from 'react-i18next'

const COLOR: Record<string, string> = {
  draft: 'bg-border-subtle text-text-3',
  creating: 'bg-accent-light text-accent',
  created: 'bg-success-light text-success',
  archived: 'bg-warning-light text-warning',
}

export default function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation()
  const label = t(`ontology.status_${status}`, status)
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${COLOR[status] ?? 'bg-border-subtle text-text-3'}`}>
      {label}
    </span>
  )
}
