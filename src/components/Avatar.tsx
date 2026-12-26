import { useEffect, useRef, useState } from 'react'
import { photoUrl, publicPhoto } from '../services/avatar'
export function Avatar({
  name = '',
  url,
  lookup = false,
}: {
  name?: string
  url?: string
  lookup?: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [photo, change] = useState<{ name: string; src?: string }>()
  const [broken, fail] = useState('')
  const src = photoUrl(url) || (photo?.name === name ? photo.src : undefined)
  useEffect(() => {
    if (!lookup || photoUrl(url) || !ref.current || !name) return
    let active = true
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      observer.disconnect()
      void publicPhoto(name, () => active).then((src) => {
        if (active) change({ name, src })
      })
    })
    observer.observe(ref.current)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [url, name, lookup])
  const hue = [159, 215, 265, 32, 191][Array.from(name).reduce((a, c) => a + c.charCodeAt(0), 0) % 5]
  const initials = name
    .trim()
    .split(/[ _-]+/)
    .slice(0, 2)
    .map((s) => Array.from(s)[0])
    .join('')
    .toUpperCase()
  return (
    <span
      ref={ref}
      aria-hidden
      className="avatar"
      style={{ backgroundColor: 'hsl(' + hue + ' 32% 21%)', color: 'hsl(' + hue + ' 73% 82%)' }}
    >
      {src && src !== broken ? (
        <img alt="" loading="lazy" referrerPolicy="no-referrer" src={src} onError={() => fail(src)} />
      ) : (
        initials || '?'
      )}
    </span>
  )
}
