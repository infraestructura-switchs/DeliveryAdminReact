import { cloneElement, useEffect, useId, useRef, type ReactElement, type ReactNode, type ChangeEventHandler, type FormEventHandler } from 'react';

export function FormField({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return <div className="form-field"><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>;
}
export function DateField({ label, ...props }: { label: string; type?: 'date' | 'datetime-local'; value: string; required?: boolean; onChange: ChangeEventHandler<HTMLInputElement> }) {
  return <FormField label={label}><input type="date" {...props} /></FormField>;
}
export function FilterBar({ children, onSubmit }: { children: ReactNode; onSubmit: FormEventHandler<HTMLFormElement> }) {
  return <form className="panel rates-panel filter-bar" onSubmit={onSubmit}>{children}</form>;
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <p className={error ? 'form-error' : 'form-notice'} role={error ? 'alert' : 'status'}>{children}</p>;
}
export function ConfirmAction({ children, onConfirm, onCancel, busy, title = 'Confirmar eliminación', confirmLabel = 'Eliminar', cancelLabel = 'Cancelar', focusOnOpen = false }: {
  children: ReactNode; onConfirm: () => void; onCancel: () => void; busy: boolean;
  title?: string; confirmLabel?: string; cancelLabel?: string; focusOnOpen?: boolean;
}) {
  const cancelRef=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!focusOnOpen)return
    const previous=document.activeElement
    cancelRef.current?.focus()
    return ()=>{if(previous instanceof HTMLElement&&previous.isConnected)previous.focus()}
  },[focusOnOpen])
  return <div className="confirm-box" role="alertdialog" aria-label={title} onKeyDown={e=>{if(focusOnOpen&&e.key==='Escape'&&!busy)onCancel()}}>
    <p>{children}</p><div className="form-actions">
      <button ref={cancelRef} className="button" type="button" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
      <button className="button primary" type="button" onClick={onConfirm} disabled={busy}>{confirmLabel}</button>
    </div>
  </div>;
}
