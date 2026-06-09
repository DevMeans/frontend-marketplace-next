import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getProductById } from '@/lib/marketplace-api';
import { formatCurrencyPEN } from '@/lib/format';
import { ProductDetailPurchase } from '@/components/product-detail-purchase';
import { ProductDetailGallery } from '@/components/product-detail-gallery';
import { ProductCartChip } from '@/components/product-cart-chip';
import {
  absoluteUrl,
  buildMarketplaceProductPath,
  buildSeoDescription,
  createProductSlug,
  resolveProductIdFromRouteToken,
  resolveProductSeoImage,
} from '@/lib/seo';
import type { MarketplaceCatalogProduct } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface ProductPageProps {
  params: Promise<{ productSlug: string }>;
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function productAvailabilityLabel(product: MarketplaceCatalogProduct): string {
  const totalAvailableStock = Number(product?.totalAvailableStock || 0);
  if (!product?.hasStock || totalAvailableStock <= 0) {
    return 'Pedido sujeto a disponibilidad';
  }
  if (totalAvailableStock < 3) {
    return 'Por agotarse';
  }
  return 'Disponible';
}

function buildProductJsonLd(product: MarketplaceCatalogProduct, detailPath: string, description: string) {
  const canonicalUrl = absoluteUrl(detailPath);
  const images = [
    ...(product.imageUrl ? [product.imageUrl] : []),
    ...(product.images || []).map((image) => image.url).filter((url) => !!url),
  ]
    .map((url) => absoluteUrl(url))
    .filter((url, index, list) => list.indexOf(url) === index);

  const offers = (product.variants || []).slice(0, 30).map((variant) => ({
    '@type': 'Offer',
    sku: variant.sku || undefined,
    price: Number(variant.price || 0).toFixed(2),
    priceCurrency: 'PEN',
    availability: Number(variant.availableStock || 0) > 0
      ? 'https://schema.org/InStock'
      : 'https://schema.org/PreOrder',
    url: canonicalUrl,
  }));

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': canonicalUrl,
    url: canonicalUrl,
    name: product.name,
    description,
    image: images,
    category: product.category?.name || undefined,
    sku: product.variants?.[0]?.sku || undefined,
    offers: offers.length > 0 ? offers : {
      '@type': 'AggregateOffer',
      lowPrice: Number(product.minPrice || 0).toFixed(2),
      highPrice: Number(product.maxPrice || product.minPrice || 0).toFixed(2),
      priceCurrency: 'PEN',
      offerCount: Number(product.variants?.length || 0),
      availability: product.hasStock ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
      url: canonicalUrl,
    },
  };
}

function productBreadcrumbJsonLd(product: MarketplaceCatalogProduct, detailPath: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Inicio',
        item: absoluteUrl('/'),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Marketplace',
        item: absoluteUrl('/marketplace'),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.name,
        item: absoluteUrl(detailPath),
      },
    ],
  };
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { productSlug } = await params;
  const productId = resolveProductIdFromRouteToken(productSlug);

  if (!productId) {
    return {
      title: 'Producto invalido | Marketplace mayorista',
      description: 'No se encontro un producto valido para mostrar.',
      robots: {
        index: false,
        follow: false,
      },
      alternates: {
        canonical: '/marketplace/products',
      },
    };
  }

  try {
    const product = await getProductById(productId);
    const canonicalPath = buildMarketplaceProductPath(product);
    const description = buildSeoDescription(product.name, stripHtml(String(product.description || '')));
    const productSeoImage = resolveProductSeoImage(product);
    const image = productSeoImage ? absoluteUrl(String(productSeoImage)) : null;
    const fallbackImage = absoluteUrl('/opengraph-image');
    const socialImage = image || fallbackImage;
    const canonicalUrl = absoluteUrl(canonicalPath);

    return {
      title: `${product.name} | Marketplace mayorista`,
      description,
      alternates: {
        canonical: canonicalPath,
      },
      openGraph: {
        type: 'website',
        title: `${product.name} | Marketplace mayorista`,
        description,
        url: canonicalUrl,
        images: [{ url: socialImage, alt: `${product.name} - imagen principal` }],
      },
      twitter: {
        card: 'summary_large_image',
        title: `${product.name} | Marketplace mayorista`,
        description,
        images: [socialImage],
      },
      keywords: ['producto mayorista', product.name, product.category?.name || 'catalogo mayorista'],
      robots: {
        index: true,
        follow: true,
      },
    };
  } catch {
    return {
      title: 'Producto no disponible | Marketplace mayorista',
      description: 'No fue posible cargar este producto.',
      robots: {
        index: false,
        follow: false,
      },
      alternates: {
        canonical: '/marketplace/products',
      },
    };
  }
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { productSlug } = await params;
  const productId = resolveProductIdFromRouteToken(productSlug);

  if (!productId) {
    notFound();
  }

  const product = await getProductById(productId).catch(() => null);
  if (!product) {
    notFound();
  }

  const canonicalSlug = createProductSlug(product.name, product.id);
  if (productSlug !== canonicalSlug) {
    redirect(`/marketplace/products/${canonicalSlug}`);
  }

  const canonicalPath = buildMarketplaceProductPath(product);
  const description = buildSeoDescription(product.name, stripHtml(String(product.description || '')));
  const jsonLd = buildProductJsonLd(product, canonicalPath, description);
  const breadcrumbJsonLd = productBreadcrumbJsonLd(product, canonicalPath);
  const fallbackMainImage = resolveProductSeoImage(product);
  const availability = productAvailabilityLabel(product);
  const hasRange = Number(product.minPrice) !== Number(product.maxPrice);
  const productColorOptions = (product.colors || []).length > 0
    ? product.colors
    : Array.from(
        new Map(
          (product.variants || [])
            .filter((variant) => variant.color)
            .map((variant) => [Number(variant.color!.id), variant.color!]),
        ).values(),
      );
  const galleryColorFallbacks = productColorOptions.map((color) => {
    const colorName = String(color?.name || '').trim();
    const colorId = Number(color?.id || 0);
    const matchingVariant = (product.variants || []).find((variant) => {
      const variantColorId = Number(variant?.color?.id || 0);
      const variantColorName = String(variant?.color?.name || '').trim();
      return (colorId > 0 && variantColorId === colorId) || (colorName && variantColorName === colorName);
    });

    return {
      id: colorId,
      name: colorName || 'Unico',
      hex: color?.hex ?? null,
      imageUrl: matchingVariant?.imageUrl || null,
    };
  });

  return (
    <section className="detail-page">
      <div className="detail-layout">
        <aside className="gallery-panel">
          <ProductDetailGallery
            productName={product.name}
            images={product.images || []}
            fallbackImageUrl={fallbackMainImage || ''}
            colorFallbacks={galleryColorFallbacks}
          />
        </aside>

        <section className="offer-panel">
          <header className="detail-head">
            <div>
              <Link href="/marketplace" className="back-link">Volver al catalogo</Link>
              <h1>{product.name}</h1>
              <p className="detail-meta">
                {product.category?.name || 'Sin categoria'} -{' '}
                {hasRange
                  ? `${formatCurrencyPEN(product.minPrice)} - ${formatCurrencyPEN(product.maxPrice)}`
                  : formatCurrencyPEN(product.minPrice)}
              </p>
              <p className={`detail-availability ${availability !== 'Disponible' ? 'warning' : ''}`}>
                {availability}
              </p>
            </div>
            <ProductCartChip />
          </header>
          <ProductDetailPurchase product={product} />
        </section>

        {product.description ? (
          <section className="detail-description-panel">
            <details className="product-description-card product-description-toggle">
              <summary className="product-description-summary">Descripcion del producto</summary>
              <div className="product-description-body" dangerouslySetInnerHTML={{ __html: String(product.description) }} />
            </details>
          </section>
        ) : null}
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
    </section>
  );
}
