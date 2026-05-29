interface Props {
  open: boolean
  title: string
  message: string
  onConfirm: () => void
  onCancel: () => void
  confirmLabel?: string
}

export default function ConfirmDialog({ open, title, message, onConfirm, onCancel, confirmLabel = '确认删除' }: Props) {
  if (!open) return null
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg shadow-lg border border-border p-6 w-96">
        <h3 className="font-semibold text-lg mb-2 text-text-1">{title}</h3>
        <p className="text-text-3 text-sm mb-6">{message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 border border-border rounded-lg text-sm hover:bg-hover text-text-2">取消</button>
          <button onClick={onConfirm} className="px-4 py-2 bg-error text-white rounded-lg text-sm hover:opacity-90">{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
