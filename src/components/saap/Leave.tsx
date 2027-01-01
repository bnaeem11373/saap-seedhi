import { useState, type ReactNode } from "react"

export function SureButton({
  children,
  className,
  ariaLabel,
  onYes,
}: {
  children: ReactNode
  className: string
  ariaLabel?: string
  onYes: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} aria-label={ariaLabel} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open ? (
        <div className="sheet-back z-50" role="alertdialog" aria-modal="true" aria-label="Are you sure?">
          <div className="sheet max-w-xs text-center">
            <p className="display text-2xl">Are you sure?</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" className="btn btn-soft" onClick={() => setOpen(false)}>
                No
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setOpen(false)
                  onYes()
                }}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function LeaveButton({ onLeave, label = "Leave" }: { onLeave: () => void; label?: string }) {
  return (
    <SureButton className="pill-btn" onYes={onLeave}>
      {label}
    </SureButton>
  )
}
