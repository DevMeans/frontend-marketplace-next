'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MarketplaceImage } from '@/components/marketplace-image';
import { buildProductImageAlt } from '@/lib/seo';

interface ProductImageRef {
  id: number;
  url: string;
}

interface ProductDetailGalleryProps {
  productName: string;
  images: ProductImageRef[];
  fallbackImageUrl: string;
  colorFallbacks?: Array<{ id: number; name: string; hex?: string | null; imageUrl?: string | null }>;
}

interface GalleryImage {
  id: string;
  type: 'image';
  url?: string;
}

function getGalleryKey(image: GalleryImage): string {
  return `image:${image.url || ''}`;
}

export function ProductDetailGallery({ productName, images, fallbackImageUrl }: ProductDetailGalleryProps) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  const baseGalleryImages = useMemo<GalleryImage[]>(() => {
    const dedupe = new Set<string>();
    const list: GalleryImage[] = [];

    if (fallbackImageUrl && !dedupe.has(fallbackImageUrl)) {
      dedupe.add(fallbackImageUrl);
      list.push({ id: 'fallback-main', type: 'image', url: fallbackImageUrl });
    }

    for (const image of images || []) {
      const url = String(image?.url || '').trim();
      if (!url || dedupe.has(url)) {
        continue;
      }
      dedupe.add(url);
      list.push({ id: `img-${image.id}`, type: 'image', url });
    }

    return list;
  }, [fallbackImageUrl, images]);

  const [selectedImageKey, setSelectedImageKey] = useState<string>(baseGalleryImages[0] ? getGalleryKey(baseGalleryImages[0]) : '');

  const galleryImages = useMemo<GalleryImage[]>(() => {
    const selectedKey = String(selectedImageKey || '').trim();
    if (!selectedKey) {
      return baseGalleryImages;
    }

    return baseGalleryImages;
  }, [baseGalleryImages, selectedImageKey]);

  const selectedIndex = Math.max(
    0,
    galleryImages.findIndex((image) => getGalleryKey(image) === selectedImageKey),
  );
  const canSlide = galleryImages.length > 1;

  const goToImage = useCallback((index: number) => {
    if (!galleryImages.length) {
      return;
    }

    const nextIndex = (index + galleryImages.length) % galleryImages.length;
    setSelectedImageKey(getGalleryKey(galleryImages[nextIndex]));
  }, [galleryImages]);

  const goToPrevious = useCallback(() => {
    goToImage(selectedIndex - 1);
  }, [goToImage, selectedIndex]);

  const goToNext = useCallback(() => {
    goToImage(selectedIndex + 1);
  }, [goToImage, selectedIndex]);

  useEffect(() => {
    if (!galleryImages.length) {
      setSelectedImageKey('');
      return;
    }

    if (!selectedImageKey || !galleryImages.some((image) => getGalleryKey(image) === selectedImageKey)) {
      setSelectedImageKey(getGalleryKey(galleryImages[0]));
    }
  }, [galleryImages, selectedImageKey]);

  return (
    <div className="product-detail-gallery">
      {galleryImages.length > 0 ? (
        <div className="desktop-gallery-grid">
          {galleryImages.map((image, index) => (
            <figure key={`desktop-${image.id}`} className={`desktop-gallery-frame ${index === 0 ? 'featured' : ''}`}>
              {image.type === 'image' && image.url ? (
                <MarketplaceImage
                  src={image.url}
                  alt={buildProductImageAlt(productName, `vista ${index + 1}`)}
                  width={980}
                  height={1220}
                  sizes="(max-width: 1200px) 50vw, 48vw"
                  priority={index === 0}
                  loading={index === 0 ? undefined : 'lazy'}
                />
              ) : null}
            </figure>
          ))}
        </div>
      ) : null}

      <div className="gallery-stage">
        {galleryImages.length > 0 ? (
          <div className="thumb-rail">
            {galleryImages.map((image, index) => (
              <button
                key={image.id}
                type="button"
                className={`thumb-btn ${selectedImageKey === getGalleryKey(image) ? 'active' : ''}`}
                onClick={() => setSelectedImageKey(getGalleryKey(image))}
              >
                {image.type === 'image' && image.url ? (
                  <MarketplaceImage
                    src={image.url}
                    alt={buildProductImageAlt(productName, `vista ${index + 1}`)}
                    width={72}
                    height={72}
                    sizes="72px"
                    loading="lazy"
                  />
                ) : null}
              </button>
            ))}
          </div>
        ) : null}

        <div
          className="main-image"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
            setDragOffset(0);
          }}
          onTouchMove={(event) => {
            if (!canSlide || !touchStartRef.current) {
              return;
            }

            const touch = event.touches[0];
            if (!touch) {
              return;
            }

            const deltaX = touch.clientX - touchStartRef.current.x;
            const deltaY = touch.clientY - touchStartRef.current.y;

            if (Math.abs(deltaX) < 8 || Math.abs(deltaX) < Math.abs(deltaY)) {
              return;
            }

            setDragOffset(Math.max(-120, Math.min(120, deltaX)));
          }}
          onTouchEnd={(event) => {
            if (!canSlide || !touchStartRef.current) {
              touchStartRef.current = null;
              setDragOffset(0);
              return;
            }

            const touch = event.changedTouches[0];
            if (!touch) {
              touchStartRef.current = null;
              return;
            }

            const deltaX = touch.clientX - touchStartRef.current.x;
            const deltaY = touch.clientY - touchStartRef.current.y;
            touchStartRef.current = null;
            setDragOffset(0);

            if (Math.abs(deltaX) < 42 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) {
              return;
            }

            if (deltaX < 0) {
              goToNext();
            } else {
              goToPrevious();
            }
          }}
          onTouchCancel={() => {
            touchStartRef.current = null;
            setDragOffset(0);
          }}
        >
          {galleryImages.length > 0 ? (
            <div
              className="main-image-track"
              style={{
                transform: `translate3d(calc(${-selectedIndex * 100}% + ${dragOffset}px), 0, 0)`,
                transition: dragOffset ? 'none' : undefined,
              }}
            >
              {galleryImages.map((image, index) => (
                <div key={`main-${image.id}`} className="main-image-slide">
                  {image.type === 'image' && image.url ? (
                    <MarketplaceImage
                      src={image.url}
                      alt={buildProductImageAlt(productName, `imagen principal ${index + 1}`)}
                      width={980}
                      height={1220}
                      sizes="(max-width: 720px) 100vw, (max-width: 1200px) calc(100vw - 500px), 760px"
                      priority={index === 0}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="catalog-state">Sin imagen principal</div>
          )}

          {canSlide ? (
            <>
              <button type="button" className="gallery-nav-btn gallery-nav-prev" onClick={goToPrevious} aria-label="Imagen anterior">
                <span aria-hidden="true">‹</span>
              </button>
              <button type="button" className="gallery-nav-btn gallery-nav-next" onClick={goToNext} aria-label="Imagen siguiente">
                <span aria-hidden="true">›</span>
              </button>
              <div className="gallery-counter" aria-live="polite">
                {selectedIndex + 1}/{galleryImages.length}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
