import { useState } from "react"

export function LeaveButton({ onLeave, label = "Leave" }: { onLeave: () => void; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="h-9 rounded-full border border-line px-3 text-sm font-semibold" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-bg/80 px-6" role="alertdialog" aria-modal="true" aria-label="Are you sure?">
          <div className="w-full max-w-xs rounded-3xl border border-line bg-surface p-5 text-center">
            <p className="font-sans text-xl font-bold">Are you sure?</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="h-11 rounded-full border border-line text-sm font-semibold" onClick={() => setOpen(false)}>
                No
              </button>
              <button type="button" className="h-11 rounded-full bg-primary text-sm font-semibold text-bg" onClick={onLeave}>
                Yes
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
