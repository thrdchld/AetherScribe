import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';

interface ModalDialogProps {
  children: ReactNode;
  titleId: string;
  descriptionId?: string;
  initialFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  className?: string;
  closeOnBackdrop?: boolean;
  busy?: boolean;
  /** Release the native top layer while retaining the dialog's content and scroll. */
  suspended?: boolean;
  role?: 'dialog' | 'alertdialog';
}

export function ModalDialog({ children, titleId, descriptionId, initialFocus, onClose, className, closeOnBackdrop, busy, suspended = false, role = 'dialog' }: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollTop = useRef(0);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    const trigger = document.activeElement;
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    if (suspended) {
      if (dialog.open) {
        scrollTop.current = dialog.scrollTop;
        dialog.close();
      }
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
      initialFocus.current?.focus({ preventScroll: true });
      dialog.scrollTop = scrollTop.current;
    }
  }, [initialFocus, suspended]);

  useLayoutEffect(() => {
    if (suspended) return;
    const dialog = dialogRef.current!;
    if (busy) dialog.focus();
    else if (document.activeElement === dialog || !dialog.contains(document.activeElement)) initialFocus.current?.focus();
  }, [busy, initialFocus, suspended]);

  return (
    <dialog
      ref={dialogRef}
      role={role}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      tabIndex={-1}
      className={`m-auto w-[calc(100%-2rem)] border-0 bg-transparent p-0 backdrop:bg-slate-900/60 backdrop:backdrop-blur-sm ${className ?? ''}`}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const dialog = event.currentTarget;
        const controls = [...dialog.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary, [tabindex]')]
          .filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') &&
            element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible');
        const first = controls[0], last = controls.at(-1);
        const active = document.activeElement;
        if (!first) { event.preventDefault(); dialog.focus(); }
        else if (!active || active === dialog || !dialog.contains(active) || (event.shiftKey ? active === first : active === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      onClick={event => {
        if (event.target !== event.currentTarget || !closeOnBackdrop || busy) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
