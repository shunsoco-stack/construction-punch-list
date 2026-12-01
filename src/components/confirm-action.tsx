"use client";

import { useId, useRef, useState } from "react";

export function ConfirmAction({
  label,
  title,
  description,
  confirmLabel,
  failure,
  onConfirm,
  afterConfirm,
  disabled,
  className = "button button-secondary",
}: {
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  failure: string;
  onConfirm: () => boolean;
  afterConfirm?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [failed, setFailed] = useState(false);

  function open() {
    setFailed(false);
    dialog.current?.showModal();
    cancel.current?.focus();
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={open}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        className="confirm-dialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <div className="stack">
          <h2 id={titleId}>{title}</h2>
          <p id={descriptionId}>{description}</p>
          {failed && (
            <p className="form-error" role="alert">
              {failure}
            </p>
          )}
          <div className="actions">
            <button
              ref={cancel}
              type="button"
              className="button button-secondary"
              onClick={() => dialog.current?.close()}
            >
              キャンセル
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={() => {
                if (onConfirm()) {
                  dialog.current?.close();
                  afterConfirm?.();
                } else setFailed(true);
              }}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
