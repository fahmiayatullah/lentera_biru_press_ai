import { useEffect, useId, useRef } from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const chosen = dialog.returnValue;
    dialog.returnValue = '';
    if (chosen === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      onCancel={(e) => {
        e.preventDefault();
        dialogRef.current?.close('cancel');
      }}
    >
      <div className="p-7">
        <h2 id={titleId} className="font-serif text-lg font-bold text-editorial-dark mb-2">
          {title}
        </h2>
        <p id={descId} className="text-sm text-editorial-gray leading-relaxed mb-7">
          {description}
        </p>
        <form method="dialog" className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="submit"
            value="cancel"
            autoFocus={destructive}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-editorial-dark hover:bg-slate-50 transition cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            value="confirm"
            autoFocus={!destructive}
            className={`px-4 py-2 text-xs font-semibold rounded-xl text-white transition cursor-pointer ${
              destructive
                ? 'bg-editorial-red hover:bg-editorial-red-hover'
                : 'bg-lentera-blue hover:bg-lentera-blue-hover'
            }`}
          >
            {confirmLabel}
          </button>
        </form>
      </div>
    </dialog>
  );
}
