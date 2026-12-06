'use client';

import { useEffect, useRef, useState } from 'react';
import { ProductForm } from '@/components/product-form';

const TITLE_ID = 'dialogo-nuevo-producto-titulo';

interface ProductCreateDialogProps {
  onCreated: () => void;
  onClose: () => void;
}

/**
 * Native modal <dialog> hosting ProductForm for creating a product without
 * leaving the list. Escape is ignored while a save request is in flight.
 */
export function ProductCreateDialog({
  onCreated,
  onClose,
}: ProductCreateDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => {
      if (element?.open) element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="dialogo dialogo-formulario"
      aria-labelledby={TITLE_ID}
      onCancel={(event) => {
        // Escape: let React own the state instead of the browser closing it.
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <ProductForm
        titleId={TITLE_ID}
        onSuccess={onCreated}
        onCancel={onClose}
        onSubmittingChange={setBusy}
      />
    </dialog>
  );
}
