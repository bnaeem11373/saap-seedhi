import { useEffect, useState } from "react"
import { Share2 } from "lucide-react"

/** Opens the phone's share sheet, or copies the text where there isn't one. */
export function ShareButton({ text, url, label, className }: { text: string; url: string; label: string; className: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text, url })
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        setCopied(true)
      }
    } catch {
      /* closed the share sheet */
    }
  }

  return (
    <button type="button" className={className} onClick={() => void share()}>
      <Share2 size={18} />
      {copied ? "Copied" : label}
    </button>
  )
}
