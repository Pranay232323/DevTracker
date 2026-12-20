import { Bell, CheckCheck } from 'lucide-react'
import { formatRelative } from '../utils/issues'

export function NotificationsPopover({
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onOpenIssueById,
  onClose,
}) {
  return (
    <div className="notif-popover" role="region" aria-label="Notifications">
      <div className="notif-head">
        <strong>Notifications {unreadCount > 0 && <span className="notif-pill">{unreadCount}</span>}</strong>
        {unreadCount > 0 && (
          <button type="button" className="text-button" onClick={onMarkAllRead}>
            <CheckCheck size={13} /> Mark all read
          </button>
        )}
      </div>

      <div className="notif-list">
        {notifications.length === 0 ? (
          <div className="notif-empty">
            <Bell size={18} />
            <span>You’re all caught up!</span>
          </div>
        ) : (
          notifications.map((item) => (
            <button
              type="button"
              key={item._id}
              className={item.read ? 'notif-item' : 'notif-item unread'}
              onClick={() => {
                if (!item.read) onMarkRead(item._id)
                onOpenIssueById(item.issue)
                onClose()
              }}
            >
              <span className={item.read ? 'notif-dot' : 'notif-dot active'} />
              <div className="notif-body">
                <p>{item.message}</p>
                <small>
                  {item.issueKey && <strong>{item.issueKey} · </strong>}
                  {formatRelative(item.createdAt)}
                </small>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
