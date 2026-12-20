import { Bug, CheckSquare, Sparkles, Zap } from 'lucide-react'

export function IssueTypeBadge({ type = 'Bug', compact = false }) {
  const normalized = type.toLowerCase()
  const Icon =
    type === 'Feature'
      ? Sparkles
      : type === 'Task'
        ? CheckSquare
        : type === 'Improvement'
          ? Zap
          : Bug

  return (
    <span className={`type-badge type-${normalized}`} title={type}>
      <Icon size={12} strokeWidth={2.2} />
      {!compact && <span>{type}</span>}
    </span>
  )
}
