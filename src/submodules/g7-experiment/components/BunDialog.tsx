import React, { useEffect, useRef } from 'react';
import s from '../styles/Inquiry.module.css';

interface DialogProps {
  title: string;
  close: () => void;
  children: React.ReactNode;
  reading?: boolean;
}
export default function Dialog({ title, close, children, reading = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const previous = document.activeElement;
    if (typeof el.showModal === 'function') el.showModal();
    else el.setAttribute('open', '');
    return () => {
      el.close?.();
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className={[s.dialog, reading ? s.reading : s.zoom].join(' ')}
      ref={ref}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      aria-label={title}
      onClick={e => {
        if (e.target === ref.current) close();
      }}
    >
      <div className={s.dialogHead}>
        <h2>{title}</h2>
        <button
          type="button"
          onClick={close}
          aria-label={reading ? '关闭资料' : '关闭'}
          data-testid={reading ? 'material-modal-close' : undefined}
        >
          ×
        </button>
      </div>
      <div className={s.dialogBody}>{children}</div>
    </dialog>
  );
}
