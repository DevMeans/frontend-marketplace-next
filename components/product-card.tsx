import Link from 'next/link';
import { ColorSwatch } from '@/components/color-swatch';
import { MarketplaceImage } from '@/components/marketplace-image';
import type { MarketplaceCatalogProduct } from '@/lib/types';
import { buildMarketplaceProductPath, buildProductImageAlt } from '@/lib/seo';
import { formatCurrencyPEN } from '@/lib/format';

interface ProductCardProps {
  product: MarketplaceCatalogProduct;
}

function getAvailabilityLabel(product: MarketplaceCatalogProduct): string {
  const totalAvailableStock = Number(product?.totalAvailableStock || 0);
  if (!product?.hasStock || totalAvailableStock <= 0) {
    return 'Pedido sujeto a disponibilidad';
  }
  if (totalAvailableStock < 3) {
    return 'Por agotarse';
  }
  return 'Disponible';
}

export function ProductCard({ product }: ProductCardProps) {
  const path = buildMarketplaceProductPath(product);
  const mainImage = product.imageUrl || product.images?.[0]?.url || '';
  const fallbackColor = product.colors?.[0] || product.variants?.find((variant) => variant.color?.hex)?.color || null;
  const imageAlt = buildProductImageAlt(product.name, 'imagen principal');
  const availability = getAvailabilityLabel(product);
  const hasRange = Number(product.minPrice) !== Number(product.maxPrice);

  return (
    <article className="product-card">
      <div className="product-image">
        {mainImage ? (
          <MarketplaceImage
            src={mainImage}
            alt={imageAlt}
            width={640}
            height={640}
            sizes="(max-width: 720px) 100vw, (max-width: 1200px) 33vw, 280px"
            loading="lazy"
          />
        ) : (
          <div className="product-color-fallback">
            <ColorSwatch
              className="product-card-swatch"
              hex={fallbackColor?.hex}
              label={`Color ${fallbackColor?.name || 'sin imagen'}`}
              showCode
            />
            <span>{fallbackColor?.name || 'Sin imagen'}</span>
          </div>
        )}
      </div>
      <div className="product-content">
        <p className="product-category">{product.category?.name || 'Sin categoria'}</p>
        <h3>{product.name}</h3>
        <p className="product-price">
          {hasRange
            ? `${formatCurrencyPEN(product.minPrice)} - ${formatCurrencyPEN(product.maxPrice)}`
            : formatCurrencyPEN(product.minPrice)}
        </p>
        <p className={`product-stock ${availability === 'Por agotarse' || availability.startsWith('Pedido') ? 'warning' : ''}`}>
          {availability}
        </p>
        <div className="meta-row">
          <span>{product.colors.length} color(es)</span>
          <span>{product.sizes.length} talla(s)</span>
          <span>{product.variants.length} variante(s)</span>
        </div>
        <Link className="view-btn" href={path}>
          Ver producto
        </Link>
      </div>
    </article>
  );
}
