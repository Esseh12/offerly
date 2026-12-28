import { Modal } from './Modal'

interface Props {
  open: boolean
  title: string
  body: string
  confirmLabel?: string
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function Confirm({ open, title, body, confirmLabel = 'Delete', busy, onConfirm, onClose }: Props) {
  return (
    <Modal open={open} onClose={onClose} label={title} className="dialog-sm">
      <div className="dialog-inner">
        <div className="dialog-header">
          <div>
            <h2>{title}</h2>
            <p>{body}</p>
          </div>
        </div>
        <div className="dialog-footer" style={{ marginTop: 18 }}>
          <button className="btn" onClick={onClose} autoFocus>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
