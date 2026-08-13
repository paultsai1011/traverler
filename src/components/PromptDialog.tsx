import { useEffect, useState } from "react";

export interface PromptRequest {
  message: string;
  defaultValue?: string;
  onSubmit: (value: string) => void;
}

interface PromptDialogProps {
  request: PromptRequest | null;
  onClose: () => void;
}

export default function PromptDialog({ request, onClose }: PromptDialogProps) {
  const [value, setValue] = useState(request?.defaultValue ?? "");

  useEffect(() => {
    setValue(request?.defaultValue ?? "");
  }, [request]);

  if (!request) return null;

  function handleSubmit() {
    if (!value.trim()) return;
    request!.onSubmit(value.trim());
    onClose();
  }

  return (
    <div className="confirm-overlay" onClick={onClose}>
      <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
        <p>{request.message}</p>
        <input
          type="text"
          value={value}
          autoFocus
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSubmit();
          }}
        />
        <div className="confirm-actions">
          <button type="button" onClick={onClose}>
            取消
          </button>
          <button type="button" onClick={handleSubmit} disabled={!value.trim()}>
            確定
          </button>
        </div>
      </div>
    </div>
  );
}
