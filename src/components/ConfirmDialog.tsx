export interface ConfirmRequest {
  message: string;
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  request: ConfirmRequest | null;
  onClose: () => void;
}

export default function ConfirmDialog({ request, onClose }: ConfirmDialogProps) {
  if (!request) return null;

  return (
    <div className="confirm-overlay" onClick={onClose}>
      <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
        <p>{request.message}</p>
        <div className="confirm-actions">
          <button type="button" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn-delete"
            onClick={() => {
              request.onConfirm();
              onClose();
            }}
          >
            確定刪除
          </button>
        </div>
      </div>
    </div>
  );
}
