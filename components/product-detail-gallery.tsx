'use client';

import { useEffect, useMemo, useState } from 'react';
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

  const selectedImage = useMemo(
    () => galleryImages.find((image) => getGalleryKey(image) === selectedImageKey) || galleryImages[0] || null,
    [galleryImages, selectedImageKey],
  );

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

        <div className="main-image">
          {selectedImage?.type === 'image' && selectedImage.url ? (
            <MarketplaceImage
              src={selectedImage.url}
              alt={buildProductImageAlt(productName, 'imagen principal')}
              width={980}
              height={1220}
              sizes="(max-width: 720px) calc(100vw - 92px), (max-width: 1200px) calc(100vw - 500px), 760px"
              priority
            />
          ) : (
            <div className="catalog-state">Sin imagen principal</div>
          )}
        </div>
      </div>
    </div>
  );
}
