'use client';

import { useEffect, useRef, useState } from 'react';
import { ProductForm } from '@/components/product-form';

const TITLE_ID = 'dialogo-producto-titulo';

interface ProductFormDialogProps {
  /** Present when editing; absent when creating. */
  productId?: string;
  onSaved: () => void;
  onClose: () => void;
}

/**
 * Native modal <dialog> hosting ProductForm for creating or editing a product
 * without leaving the current screen. Escape is ignored while saving.
 */
export function ProductFormDialog({
  productId,
  onSaved,
  onClose,
}: ProductFormDialogProps) {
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
        productId={productId}
        titleId={TITLE_ID}
        onSuccess={onSaved}
        onCancel={onClose}
        onSubmittingChange={setBusy}
      />
    </dialog>
  );
}
