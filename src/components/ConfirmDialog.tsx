import { useEffect } from 'react';
import { Trash2 } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="fixed inset-0 bg-[#252430]/35 backdrop-blur-[1px]"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-[#E7E2D8] bg-[#FFFDF9] p-6 shadow-xl">
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF0F0] text-[#B93838]">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </div>

        <h3
          id="confirm-dialog-title"
          className="font-['Plus_Jakarta_Sans'] text-lg font-semibold text-[#22212C]"
        >
          {title}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#625F72]">{message}</p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#DED8CC] bg-white px-4 py-2 text-sm font-medium text-[#464454] transition-colors duration-150 hover:bg-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-[#6452D6] whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-[#C83C3C] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#AE3131] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83C3C] whitespace-nowrap cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
