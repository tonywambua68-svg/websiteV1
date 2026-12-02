import { useRef, useState, useEffect, useCallback, MouseEvent, TouchEvent, KeyboardEvent } from 'react'
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw, Expand } from 'lucide-react'

interface ProductImage {
  url: string
  alt: string
}

interface ImageGalleryProps {
  images: ProductImage[]
  mainImg: number
  setMainImg: (index: number) => void
  onZoomOpen?: () => void
  flashSale?: boolean
  discountPercent?: number
}

const ZOOM_FACTOR = 2.5
const LENS_SIZE = 180

export default function ImageGallery({ images, mainImg, setMainImg, onZoomOpen, flashSale, discountPercent }: ImageGalleryProps) {
  const [isZooming, setIsZooming] = useState(false)
  const [lensPosition, setLensPosition] = useState({ x: 0, y: 0 })
  const [showLens, setShowLens] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(mainImg)
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null)
  const [pinchDistance, setPinchDistance] = useState<number | null>(null)
  const [lightboxZoom, setLightboxZoom] = useState(1)
  const [lightboxPan, setLightboxPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null)

  const mainImageRef = useRef<HTMLDivElement>(null)
  const mainImgRef = useRef<HTMLImageElement>(null)
  const lensRef = useRef<HTMLDivElement>(null)
  const zoomPanelRef = useRef<HTMLDivElement>(null)

  const activeImage = images[mainImg] || images[0]

  const handleMouseMove = useCallback((e: MouseEvent<HTMLDivElement>) => {
    if (!mainImageRef.current || !mainImgRef.current) return

    const rect = mainImageRef.current.getBoundingClientRect()
    const imgRect = mainImgRef.current.getBoundingClientRect()

    const x = e.clientX - rect.left
    const y = e.clientY - rect.top

    const boundedX = Math.max(LENS_SIZE / 2, Math.min(x, rect.width - LENS_SIZE / 2))
    const boundedY = Math.max(LENS_SIZE / 2, Math.min(y, rect.height - LENS_SIZE / 2))

    setLensPosition({ x: boundedX, y: boundedY })
    setShowLens(true)
    setIsZooming(true)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setShowLens(false)
    setIsZooming(false)
  }, [])

  const handleTouchStart = useCallback((e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1) {
      setTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY })
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      setPinchDistance(Math.sqrt(dx * dx + dy * dy))
      setTouchStart(null)
    }
  }, [])

  const handleTouchMove = useCallback((e: TouchEvent<HTMLDivElement>) => {
    if (!mainImageRef.current || !mainImgRef.current) return

    if (e.touches.length === 1 && touchStart) {
      const dx = e.touches[0].clientX - touchStart.x
      const dy = e.touches[0].clientY - touchStart.y

      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
        if (dx > 0 && mainImg > 0) {
          setMainImg(mainImg - 1)
        } else if (dx < 0 && mainImg < images.length - 1) {
          setMainImg(mainImg + 1)
        }
        setTouchStart(null)
      }
    } else if (e.touches.length === 2 && pinchDistance) {
      e.preventDefault()
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const newDistance = Math.sqrt(dx * dx + dy * dy)
      const scale = newDistance / pinchDistance

      if (scale > 1.1) {
        setLightboxIndex(mainImg)
        setLightboxOpen(true)
        setLightboxZoom(2)
      }
    }
  }, [touchStart, pinchDistance, mainImg, images.length, setMainImg])

  const handleTouchEnd = useCallback(() => {
    setTouchStart(null)
    setPinchDistance(null)
  }, [])

  const handleLightboxKeyDown = useCallback((e: KeyboardEvent) => {
    if (!lightboxOpen) return
    switch (e.key) {
      case 'Escape':
        setLightboxOpen(false)
        setLightboxZoom(1)
        setLightboxPan({ x: 0, y: 0 })
        break
      case 'ArrowLeft':
        setLightboxIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1))
        setLightboxZoom(1)
        setLightboxPan({ x: 0, y: 0 })
        break
      case 'ArrowRight':
        setLightboxIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0))
        setLightboxZoom(1)
        setLightboxPan({ x: 0, y: 0 })
        break
      case '+':
      case '=':
        setLightboxZoom((prev) => Math.min(prev + 0.5, 5))
        break
      case '-':
        setLightboxZoom((prev) => Math.max(prev - 0.5, 1))
        break
      case '0':
        setLightboxZoom(1)
        setLightboxPan({ x: 0, y: 0 })
        break
    }
  }, [lightboxOpen, images.length])

  useEffect(() => {
    if (lightboxOpen) {
      const handler = (e: globalThis.KeyboardEvent) => handleLightboxKeyDown(e as unknown as KeyboardEvent)
      document.addEventListener('keydown', handler)
      document.body.style.overflow = 'hidden'
      return () => {
        document.removeEventListener('keydown', handler)
        document.body.style.overflow = ''
      }
    }
  }, [lightboxOpen, handleLightboxKeyDown])

  useEffect(() => {
    setLightboxIndex(mainImg)
  }, [mainImg])

  const handleLightboxPanStart = useCallback((e: MouseEvent | TouchEvent) => {
    if (lightboxZoom <= 1) return
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    setIsPanning(true)
    setPanStart({ x: clientX - lightboxPan.x, y: clientY - lightboxPan.y })
  }, [lightboxZoom, lightboxPan])

  const handleLightboxPanMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isPanning || !panStart) return
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    setLightboxPan({ x: clientX - panStart.x, y: clientY - panStart.y })
  }, [isPanning, panStart])

  const handleLightboxPanEnd = useCallback(() => {
    setIsPanning(false)
    setPanStart(null)
  }, [])

  const handleLightboxWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const nativeEvent = e.nativeEvent
    if (nativeEvent.ctrlKey || nativeEvent.metaKey) {
      setLightboxZoom((prev) => {
        const next = prev - nativeEvent.deltaY * 0.005
        return Math.max(1, Math.min(next, 5))
      })
    } else {
      setLightboxPan((prev) => ({
        x: prev.x - nativeEvent.deltaX,
        y: prev.y - nativeEvent.deltaY,
      }))
    }
  }, [])

  const openLightbox = useCallback((index?: number) => {
    setLightboxIndex(index ?? mainImg)
    setLightboxOpen(true)
    setLightboxZoom(1)
    setLightboxPan({ x: 0, y: 0 })
  }, [mainImg])

  if (images.length === 0) return null

  const mainImageStyle = {
    width: '100%',
    height: '100%',
    objectFit: 'contain' as const,
    objectPosition: 'center' as const,
  }

  const lensStyle = {
    position: 'absolute' as const,
    width: LENS_SIZE,
    height: LENS_SIZE,
    borderRadius: '50%',
    border: '2px solid var(--color-primary)',
    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.3), 0 8px 24px -4px rgba(16, 24, 32, 0.15)',
    pointerEvents: 'none' as const,
    transform: `translate(-50%, -50%)`,
    left: lensPosition.x,
    top: lensPosition.y,
    zIndex: 20,
    opacity: showLens ? 1 : 0,
    transition: 'opacity 150ms ease',
    background: `url(${activeImage.url}) center / ${ZOOM_FACTOR * 100}% ${ZOOM_FACTOR * 100}% no-repeat`,
    backgroundPosition: `${(lensPosition.x / (mainImageRef.current?.offsetWidth || 1)) * 100}% ${(lensPosition.y / (mainImageRef.current?.offsetHeight || 1)) * 100}%`,
  }

  const zoomPanelStyle = {
    position: 'absolute' as const,
    top: 0,
    left: 'calc(100% + 12px)',
    width: '100%',
    maxWidth: 480,
    height: '100%',
    maxHeight: 420,
    borderRadius: '12px',
    overflow: 'hidden',
    boxShadow: '0 12px 40px -8px rgba(16, 24, 32, 0.2)',
    border: '1px solid var(--color-line)',
    zIndex: 30,
    opacity: showLens ? 1 : 0,
    pointerEvents: 'none' as const,
    transition: 'opacity 150ms ease',
    background: `url(${activeImage.url}) center / ${ZOOM_FACTOR * 100}% ${ZOOM_FACTOR * 100}% no-repeat`,
    backgroundPosition: `${(lensPosition.x / (mainImageRef.current?.offsetWidth || 1)) * 100}% ${(lensPosition.y / (mainImageRef.current?.offsetHeight || 1)) * 100}%`,
  }

  return (
    <>
      {/* MAIN GALLERY */}
      <div className="card p-4 mb-6">
        <div
          ref={mainImageRef}
          className="relative overflow-hidden rounded-lg bg-white mb-4"
          style={{ maxWidth: '720px', maxHeight: '420px', margin: '0 auto' }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={() => openLightbox()}
          onDoubleClick={() => openLightbox()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openLightbox()}
          aria-label="Product image gallery. Hover to zoom, click to expand."
        >
          <img
            ref={mainImgRef}
            src={activeImage.url}
            alt={activeImage.alt}
            className="w-full h-auto max-h-[380px] object-contain"
            loading="eager"
            onError={(e) => { e.currentTarget.src = '/images/products/laptop-placeholder.svg' }}
            style={mainImageStyle}
          />

          {/* Hover Zoom Lens */}
          <div ref={lensRef} style={lensStyle} aria-hidden="true" />

          {/* External Zoom Panel (desktop) */}
          <div ref={zoomPanelRef} style={zoomPanelStyle} aria-hidden="true" />

          {/* Badges */}
          {flashSale && (
            <div className="absolute top-3 left-3">
              <span className="bg-error text-white text-xs font-bold px-2 py-1 rounded">
                FLASH SALE
              </span>
            </div>
          )}
          {discountPercent && discountPercent > 0 && !flashSale && (
            <div className="absolute top-3 left-3">
              <span className="bg-primary text-white text-xs font-bold px-2 py-1 rounded">
                -{discountPercent}%
              </span>
            </div>
          )}

          {/* Zoom Indicator */}
          <div className="absolute bottom-3 right-3 flex items-center gap-1 px-2 py-1 rounded-full bg-black/60 text-white text-xs font-medium backdrop-blur-sm">
            <ZoomIn className="h-3 w-3" />
            <span>Hover to zoom</span>
          </div>
        </div>

        {/* THUMBNAILS */}
        {images.length > 1 && (
          <div className="relative">
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar" role="list" aria-label="Product images">
              {images.map((img, i) => (
                <button
                  key={`${img.url}-${i}`}
                  type="button"
                  onClick={() => setMainImg(i)}
                  onMouseEnter={() => setMainImg(i)}
                  aria-label={`View image ${i + 1}`}
                  role="listitem"
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 bg-white p-1 transition-all ${
                    mainImg === i
                      ? 'border-primary shadow-lg'
                      : 'border-transparent hover:border-primary/50'
                  }`}
                >
                  <img
                    src={img.url}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-contain transition-transform duration-200 hover:scale-105"
                    onError={(e) => { e.currentTarget.src = '/images/products/laptop-placeholder.svg' }}
                  />
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted text-center">
              {images.length} image{images.length !== 1 ? 's' : ''} &bull; Hover thumbnails to preview &bull; Click main image to expand
            </p>
          </div>
        )}

        {/* SINGLE IMAGE FALLBACK */}
        {images.length === 1 && (
          <p className="mt-2 text-xs text-muted text-center">
            Click image to expand &bull; Hover to zoom
          </p>
        )}
      </div>

      {/* LIGHTBOX / FULL-SCREEN VIEWER */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4"
          onClick={() => { setLightboxOpen(false); setLightboxZoom(1); setLightboxPan({ x: 0, y: 0 }); }}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
        >
          <button
            type="button"
            onClick={() => { setLightboxOpen(false); setLightboxZoom(1); setLightboxPan({ x: 0, y: 0 }); }}
            aria-label="Close viewer"
            className="absolute top-4 right-4 z-10 grid h-12 w-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setLightboxIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1)); setLightboxZoom(1); setLightboxPan({ x: 0, y: 0 }); }}
                aria-label="Previous image"
                className="absolute left-4 z-10 grid h-14 w-14 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
              >
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setLightboxIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0)); setLightboxZoom(1); setLightboxPan({ x: 0, y: 0 }); }}
                aria-label="Next image"
                className="absolute right-4 z-10 grid h-14 w-14 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
              >
                <ChevronRight className="h-7 w-7" />
              </button>
            </>
          )}

          <div
            className="relative max-w-[90vw] max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={handleLightboxPanStart}
            onMouseMove={handleLightboxPanMove}
            onMouseUp={handleLightboxPanEnd}
            onMouseLeave={handleLightboxPanEnd}
            onTouchStart={handleLightboxPanStart}
            onTouchMove={handleLightboxPanMove}
            onTouchEnd={handleLightboxPanEnd}
            onWheel={handleLightboxWheel}
          >
            <img
              src={images[lightboxIndex].url}
              alt={images[lightboxIndex].alt}
              className="max-w-full max-h-[80vh] object-contain rounded-lg"
              style={{
                transform: `scale(${lightboxZoom}) translate(${lightboxPan.x / lightboxZoom}px, ${lightboxPan.y / lightboxZoom}px)`,
                transformOrigin: 'center center',
                transition: lightboxZoom > 1 ? 'none' : 'transform 0.2s ease',
                cursor: lightboxZoom > 1 ? 'grab' : 'zoom-in',
              }}
              onError={(e) => { e.currentTarget.src = '/images/products/laptop-placeholder.svg' }}
            />
          </div>

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-4 text-white text-sm">
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-sm">
              <span>{lightboxIndex + 1} / {images.length}</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full backdrop-blur-sm">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setLightboxZoom((prev) => Math.max(prev - 0.5, 1)); }}
                aria-label="Zoom out"
                className="p-1 text-white hover:text-primary transition-colors"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="w-12 text-center">{Math.round(lightboxZoom * 100)}%</span>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setLightboxZoom((prev) => Math.min(prev + 0.5, 5)); }}
                aria-label="Zoom in"
                className="p-1 text-white hover:text-primary transition-colors"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setLightboxZoom(1); setLightboxPan({ x: 0, y: 0 }); }}
              aria-label="Reset zoom"
              className="p-2 bg-white/10 rounded-full text-white hover:bg-white/20 transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); window.open(images[lightboxIndex].url, '_blank'); }}
              aria-label="Open original image"
              className="p-2 bg-white/10 rounded-full text-white hover:bg-white/20 transition-colors"
            >
              <Expand className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}