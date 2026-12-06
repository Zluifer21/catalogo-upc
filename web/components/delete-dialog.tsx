'use client';

import { useEffect, useRef } from 'react';

interface DeleteDialogProps {
  /** What is about to be deleted, in words the user recognizes. */
  productName: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation before deleting. A native modal <dialog> gives the focus trap,
 * the backdrop and Escape for free; focus starts on «Cancelar», the safe choice.
 */
export function DeleteDialog({
  productName,
  busy,
  error,
  onConfirm,
  onCancel,
}: DeleteDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    cancelButton.current?.focus();
    return () => {
      if (element?.open) element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="dialogo"
      aria-labelledby="dialogo-titulo"
      aria-describedby="dialogo-texto"
      onCancel={(event) => {
        // Escape: let React own the state instead of the browser closing it.
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 id="dialogo-titulo">Eliminar producto</h2>
      <p id="dialogo-texto">
        ¿Eliminar «{productName}»? Esta acción no se puede deshacer.
      </p>
      {error && (
        <p role="alert" className="error-formulario">
          {error}
        </p>
      )}
      <div className="acciones-formulario">
        <button
          type="button"
          className="peligro"
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Eliminando…' : 'Eliminar'}
        </button>
        <button
          ref={cancelButton}
          type="button"
          className="secundario"
          onClick={onCancel}
          disabled={busy}
        >
          Cancelar
        </button>
      </div>
    </dialog>
  );
}
