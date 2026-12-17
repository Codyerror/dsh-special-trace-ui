/**
 * Self-contained attachment image gallery for chat bubbles. The host's
 * `conversation.trajectory.images` slot is owned by the native trajectory
 * registration, so this plugin resolves the same authorized loader directly
 * and renders its own thumbnails instead of declaring the occupied child slot.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type { MessageImageLoader } from '@deepseek-ai/dsh-client-ui-conversation/client'

/** One image addressed to the gallery. */
export interface TrajectoryImageEntry {
  attachment: ImageAttachmentRef
  label?: string
}

/** Props for the attachment gallery. */
export interface TrajectoryImagesProps {
  images: readonly TrajectoryImageEntry[]
  align?: 'start' | 'center'
  thumbnail?: boolean
  loadImage: MessageImageLoader
}

/** Resolve and show each attachment thumbnail. */
export function TrajectoryImages({ images, align = 'start', thumbnail = false, loadImage }: TrajectoryImagesProps): ReactNode {
  const [urls, setUrls] = useState<ReadonlyMap<string, string>>(() => {
    const initial = new Map<string, string>()
    for (const entry of images) {
      const cached = loadImage.peek?.(entry.attachment)
      if (cached !== undefined) initial.set(entry.attachment.attachmentId, cached)
    }
    return initial
  })

  const imageKey = images.map(entry => entry.attachment.attachmentId).join('\u0000')
  useEffect(() => {
    let cancelled = false
    for (const entry of images) {
      const id = entry.attachment.attachmentId
      const cached = loadImage.peek?.(entry.attachment)
      if (cached !== undefined) {
        setUrls((current) => {
          if (current.get(id) === cached) return current
          const next = new Map(current)
          next.set(id, cached)
          return next
        })
        continue
      }
      void loadImage(entry.attachment).then((url) => {
        if (cancelled) return
        setUrls((current) => {
          if (current.get(id) === url) return current
          const next = new Map(current)
          next.set(id, url)
          return next
        })
      }).catch(() => {
        // A failed authorized read leaves the text fallback in place.
      })
    }
    return () => { cancelled = true }
    // Identity by attachment id: the caller rebuilds `images` arrays each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageKey, loadImage])

  return (
    <div className="tc-images" data-align={align} data-thumbnail={thumbnail || undefined}>
      {images.map((entry, index) => {
        const url = urls.get(entry.attachment.attachmentId)
        const alt = entry.label ?? entry.attachment.name ?? `image ${index + 1}`
        return url === undefined
          ? <span className="tc-imageFallback" key={`${entry.attachment.attachmentId}:${index}`}>{alt}</span>
          : (
            <img
              key={`${entry.attachment.attachmentId}:${index}`}
              className="tc-image"
              src={url}
              alt={alt}
              data-thumbnail={thumbnail || undefined}
            />
          )
      })}
    </div>
  )
}
