import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  Clock3,
  Flame,
  ListFilter,
  LoaderCircle,
} from 'lucide-react'
import { IssueTable } from './IssueTable'
import { IssueTypeBadge } from './IssueTypeBadge'
import { formatDate, isOverdue } from '../utils/issues'

export function DashboardOverview({
  issues,
  counts,
  loading,
  loadError,
  onRetry,
  onOpenIssue,
  onStatusChange,
  onPriorityChange,
  onQuickFilter,
  onViewAll,
  onOpenBoard,
}) {
  const highPriorityOpen = issues.filter(
    (issue) => issue.priority === 'High' && issue.status !== 'Resolved',
  )
  const overdueIssues = issues.filter(isOverdue)
  const attentionList = Array.from(
    new Map([...overdueIssues, ...highPriorityOpen].map((item) => [item._id, item])).values(),
  ).slice(0, 5)

  const total = counts.total || 0
  const pct = (value) => (total ? Math.round((value / total) * 100) : 0)
  const highCount = issues.filter((i) => i.priority === 'High').length
  const mediumCount = issues.filter((i) => i.priority === 'Medium').length
  const lowCount = issues.filter((i) => i.priority === 'Low').length

  return (
    <>
      <section className="metrics metrics-5" aria-label="Issue summary">
        <button className="metric-card clickable" type="button" onClick={() => onQuickFilter({})}>
          <div className="metric-top"><span>Total issues</span><span className="metric-icon purple"><ListFilter size={17} /></span></div>
          <strong>{loading ? '…' : loadError ? '—' : counts.total}</strong>
          <small>Across workspace</small>
        </button>
        <button className="metric-card clickable" type="button" onClick={() => onQuickFilter({ status: 'Open' })}>
          <div className="metric-top"><span>Open</span><span className="metric-icon blue"><CircleDot size={17} /></span></div>
          <strong>{loading ? '…' : loadError ? '—' : counts.open}</strong>
          <small>Ready to pick up</small>
        </button>
        <button className="metric-card clickable" type="button" onClick={() => onQuickFilter({ status: 'In Progress' })}>
          <div className="metric-top"><span>In progress</span><span className="metric-icon amber"><Clock3 size={17} /></span></div>
          <strong>{loading ? '…' : loadError ? '—' : counts.inProgress}</strong>
          <small>Being worked on</small>
        </button>
        <button className="metric-card clickable" type="button" onClick={() => onQuickFilter({ status: 'Resolved' })}>
          <div className="metric-top"><span>Resolved</span><span className="metric-icon green"><CheckCircle2 size={17} /></span></div>
          <strong>{loading ? '…' : loadError ? '—' : counts.resolved}</strong>
          <small>{total ? `${pct(counts.resolved)}% completion` : 'Completed issues'}</small>
        </button>
        <button className="metric-card clickable" type="button" onClick={() => onQuickFilter({ priority: 'High' })}>
          <div className="metric-top"><span>Needs attention</span><span className="metric-icon red"><Flame size={17} /></span></div>
          <strong>{loading ? '…' : loadError ? '—' : highPriorityOpen.length}</strong>
          <small>{overdueIssues.length > 0 ? `${overdueIssues.length} overdue` : 'High priority open'}</small>
        </button>
      </section>

      {!loading && !loadError && (
        <section className="overview-grid">
          <div className="panel insight-panel">
            <div className="panel-heading compact">
              <div>
                <h2>Workflow health</h2>
                <p>Live distribution by status and priority.</p>
              </div>
              <button className="text-button" type="button" onClick={onOpenBoard}>
                Open board <ArrowUpRight size={14} />
              </button>
            </div>
            <div className="insight-body">
              <div className="progress-group">
                <div className="progress-label">
                  <span>Status progress</span>
                  <strong>{pct(counts.resolved)}% resolved</strong>
                </div>
                <div className="stacked-bar" role="img" aria-label={`Open ${counts.open}, In Progress ${counts.inProgress}, Resolved ${counts.resolved}`}>
                  {counts.resolved > 0 && (
                    <span className="seg seg-resolved" style={{ width: `${pct(counts.resolved)}%` }} title={`Resolved: ${counts.resolved}`} />
                  )}
                  {counts.inProgress > 0 && (
                    <span className="seg seg-progress" style={{ width: `${pct(counts.inProgress)}%` }} title={`In Progress: ${counts.inProgress}`} />
                  )}
                  {counts.open > 0 && (
                    <span className="seg seg-open" style={{ width: `${pct(counts.open)}%` }} title={`Open: ${counts.open}`} />
                  )}
                </div>
                <div className="legend-row">
                  <span><i className="dot-open" /> Open ({counts.open})</span>
                  <span><i className="dot-progress" /> In progress ({counts.inProgress})</span>
                  <span><i className="dot-resolved" /> Resolved ({counts.resolved})</span>
                </div>
              </div>

              <div className="priority-bars">
                {[
                  { label: 'High', value: highCount, cls: 'bar-high' },
                  { label: 'Medium', value: mediumCount, cls: 'bar-medium' },
                  { label: 'Low', value: lowCount, cls: 'bar-low' },
                ].map((row) => (
                  <div className="priority-bar-row" key={row.label}>
                    <span className="priority-bar-label">{row.label}</span>
                    <div className="priority-bar-track">
                      <span className={row.cls} style={{ width: `${pct(row.value)}%` }} />
                    </div>
                    <strong className="priority-bar-count">{row.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="panel attention-panel">
            <div className="panel-heading compact">
              <div>
                <h2>Needs attention</h2>
                <p>High priority &amp; overdue items.</p>
              </div>
              <button className="text-button" type="button" onClick={() => onQuickFilter({ priority: 'High' })}>
                Filter <ArrowUpRight size={14} />
              </button>
            </div>
            <div className="attention-list">
              {attentionList.length === 0 ? (
                <div className="attention-empty">
                  <CheckCircle2 size={20} />
                  <span>All clear! No overdue or urgent open issues.</span>
                </div>
              ) : (
                attentionList.map((item) => {
                  const overdue = isOverdue(item)
                  return (
                    <button
                      type="button"
                      key={item._id}
                      className="attention-item"
                      onClick={() => onOpenIssue(item)}
                    >
                      <IssueTypeBadge type={item.type || 'Bug'} compact />
                      <div className="attention-text">
                        <strong>{item.title}</strong>
                        <small>
                          {item.assignee || 'Unassigned'} · {item.status}
                        </small>
                      </div>
                      {overdue ? (
                        <span className="due-pill overdue">
                          <AlertTriangle size={10} /> {formatDate(item.dueDate).replace(/, \d{4}$/, '')}
                        </span>
                      ) : (
                        <span className="priority priority-high">High</span>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </section>
      )}

      <section className="panel recent-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent issues</h2>
            <p>Your latest updates, all in one place.</p>
          </div>
          <button className="text-button" onClick={onViewAll} type="button">
            View all <ArrowUpRight size={15} />
          </button>
        </div>
        {loading ? (
          <div className="loading-state"><LoaderCircle className="spin" size={21} /> Loading issues…</div>
        ) : loadError ? (
          <div className="connection-error">
            <p>Issues couldn’t be loaded from the server.</p>
            <button className="button button-quiet" onClick={onRetry} type="button">Try again</button>
          </div>
        ) : (
          <IssueTable
            issues={issues.slice(0, 6)}
            onOpen={onOpenIssue}
            onStatusChange={onStatusChange}
            onPriorityChange={onPriorityChange}
          />
        )}
      </section>

      <div className="dashboard-footnote">
        <span className={loadError ? 'online-dot offline' : 'online-dot'} />
        {loading ? 'Connecting to the issue API…' : loadError ? 'Unable to load issue data' : 'Synced live with MongoDB'}
      </div>
    </>
  )
}
