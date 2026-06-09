import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductCard } from '@/components/product-card';
import { MarketplaceCartShortcut } from '@/components/marketplace-cart-shortcut';
import { getProducts } from '@/lib/marketplace-api';
import { absoluteUrl, buildMarketplaceProductPath } from '@/lib/seo';
import type { MarketplaceCatalogProduct, MarketplaceCatalogResponse, PublicProductFilters } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
const defaultSocialImage = absoluteUrl('/opengraph-image');

export const metadata: Metadata = {
  title: 'Marketplace mayorista | Catalogo de productos',
  description: 'Explora el marketplace mayorista con precios por volumen y rutas SEO amigables.',
  alternates: {
    canonical: '/marketplace',
  },
  openGraph: {
    title: 'Marketplace mayorista | Catalogo de productos',
    description: 'Explora el marketplace mayorista con precios por volumen y rutas SEO amigables.',
    type: 'website',
    url: '/marketplace',
    images: [
      {
        url: defaultSocialImage,
        alt: 'Marketplace mayorista',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Marketplace mayorista | Catalogo de productos',
    description: 'Explora el marketplace mayorista con precios por volumen y rutas SEO amigables.',
    images: [defaultSocialImage],
  },
};

interface MarketplacePageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function toPositiveInt(value: string | undefined): number | undefined {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return undefined;
  return parsed;
}

function buildFilters(params: Record<string, string | string[] | undefined>): PublicProductFilters {
  const search = String(firstParam(params.search) || '').trim();
  const categoryId = toPositiveInt(firstParam(params.categoryId));
  const colorId = toPositiveInt(firstParam(params.colorId));
  const sizeId = toPositiveInt(firstParam(params.sizeId));
  const availability = String(firstParam(params.availability) || 'ALL').toUpperCase();

  return {
    skip: 1,
    take: 60,
    search: search || undefined,
    categoryId,
    colorId,
    sizeId,
    inStock: availability === 'IN_STOCK' ? true : (availability === 'UNDER_ORDER' ? false : undefined),
    allowBackorder: availability === 'IN_STOCK' ? false : undefined,
  };
}

function uniqueById<T extends { id: number }>(items: T[]): T[] {
  const map = new Map<number, T>();
  for (const item of items) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function deriveFilters(products: MarketplaceCatalogProduct[]) {
  const categories = uniqueById(
    products
      .filter((product) => product.category?.id)
      .map((product) => ({ id: Number(product.category!.id), name: String(product.category!.name) })),
  );
  const colors = uniqueById(
    products.flatMap((product) => product.colors.map((color) => ({
      id: Number(color.id),
      name: String(color.name),
      hex: color.hex ?? null,
    }))),
  );
  const sizes = uniqueById(
    products.flatMap((product) => product.sizes.map((size) => ({
      id: Number(size.id),
      name: String(size.name),
    }))),
  );

  return { categories, colors, sizes };
}

function collectionJsonLd(products: MarketplaceCatalogProduct[], total: number) {
  const url = absoluteUrl('/marketplace');
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Marketplace mayorista',
    description: total > 0
      ? `Explora ${total} productos del marketplace mayorista con precios por volumen.`
      : 'Explora el marketplace mayorista con precios por volumen y catalogo actualizado.',
    url,
    numberOfItems: total,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: products.slice(0, 10).map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: product.name,
        url: absoluteUrl(buildMarketplaceProductPath(product)),
      })),
    },
  };
}

function marketplaceBreadcrumbJsonLd() {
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
    ],
  };
}

function buildCatalogHref(overrides: {
  search?: string | null;
  categoryId?: number | null;
  colorId?: number | null;
  sizeId?: number | null;
  availability?: string | null;
}) {
  const params = new URLSearchParams();
  const search = String(overrides.search || '').trim();
  if (search) params.set('search', search);
  if (overrides.categoryId) params.set('categoryId', String(overrides.categoryId));
  if (overrides.colorId) params.set('colorId', String(overrides.colorId));
  if (overrides.sizeId) params.set('sizeId', String(overrides.sizeId));
  if (overrides.availability && overrides.availability !== 'ALL') {
    params.set('availability', overrides.availability);
  }
  const query = params.toString();
  return query ? `/marketplace?${query}` : '/marketplace';
}

export default async function MarketplacePage(props: MarketplacePageProps) {
  const rawSearchParams = (await props.searchParams) || {};
  const filters = buildFilters(rawSearchParams);
  const search = String(firstParam(rawSearchParams.search) || '');
  const selectedCategoryId = toPositiveInt(firstParam(rawSearchParams.categoryId)) || null;
  const selectedColorId = toPositiveInt(firstParam(rawSearchParams.colorId)) || null;
  const selectedSizeId = toPositiveInt(firstParam(rawSearchParams.sizeId)) || null;
  const availability = String(firstParam(rawSearchParams.availability) || 'ALL').toUpperCase();

  let response: MarketplaceCatalogResponse = {
    data: [],
    total: 0,
    page: 1,
    limit: 60,
    hasMore: false,
  };
  let errorMessage = '';

  try {
    response = await getProducts(filters);
  } catch {
    errorMessage = 'No se pudo cargar el catalogo. Verifica conexion o URL del backend.';
  }

  const products = response.data || [];
  const { categories, colors, sizes } = deriveFilters(products);
  const totalProducts = Number(response.total || products.length);
  const jsonLd = collectionJsonLd(products, totalProducts);
  const breadcrumbJsonLd = marketplaceBreadcrumbJsonLd();
  const activeFilterCount = [
    selectedCategoryId,
    selectedColorId,
    selectedSizeId,
    availability !== 'ALL' ? availability : null,
  ].filter(Boolean).length;

  return (
    <section className="marketplace-page">
      <header className="marketplace-hero">
        <div>
          <p className="hero-kicker">Catalogo mayorista</p>
          <h1>Encuentra polos por color y talla</h1>
          <p className="hero-subtitle">
            Elige un modelo, revisa variantes y arma tu pedido en pocos pasos.
          </p>
        </div>
        <MarketplaceCartShortcut className="cart-shortcut desktop-only" label="Pedido" />
      </header>

      <div className="marketplace-layout">
        <aside className="filters-panel">
          <form method="get" className="filters-form">
            <div className="filters-header">
              <h2>Busca rapido</h2>
              <Link className="link-btn" href="/marketplace">Limpiar</Link>
            </div>

            <input type="hidden" name="categoryId" value={selectedCategoryId || ''} />

            <div className="filter-block filter-search-block">
              <label htmlFor="marketplace-search">Buscar</label>
              <div className="filter-search-row">
                <input id="marketplace-search" type="search" name="search" defaultValue={search} placeholder="Ej. polo rosado, negro XL" />
                <button type="submit">Buscar</button>
              </div>
            </div>

            <div className="filter-block">
              <span>Categorias</span>
              <div className="quick-filter-row">
                <Link
                  className={`quick-filter-chip ${selectedCategoryId === null ? 'active' : ''}`}
                  href={buildCatalogHref({ search, categoryId: null, colorId: selectedColorId, sizeId: selectedSizeId, availability })}
                >
                  Todo
                </Link>
                {categories.map((category) => (
                  <Link
                    key={category.id}
                    className={`quick-filter-chip ${selectedCategoryId === category.id ? 'active' : ''}`}
                    href={buildCatalogHref({ search, categoryId: category.id, colorId: selectedColorId, sizeId: selectedSizeId, availability })}
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            </div>

            <details className="filters-advanced-toggle">
              <summary>
                <span>Mas filtros</span>
                <strong>{activeFilterCount > 0 ? `${activeFilterCount} activo(s)` : 'Color, talla y stock'}</strong>
              </summary>

              <div className="filters-advanced">
                <div className="filter-block color-filter-block">
                  <span>Color</span>
                  <div className="option-list">
                    <label className="option-choice">
                      <input type="radio" name="colorId" value="" defaultChecked={selectedColorId === null} />
                      <span>Todos</span>
                    </label>
                    {colors.map((color) => (
                      <label key={color.id} className="option-choice option-choice-color">
                        <input
                          type="radio"
                          name="colorId"
                          value={String(color.id)}
                          defaultChecked={selectedColorId === color.id}
                        />
                        <span>
                          <i style={{ background: color.hex || '#cbd5e1' }} />
                          {color.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="filter-block size-filter-block">
                  <span>Talla</span>
                  <div className="option-list">
                    <label className="option-choice">
                      <input type="radio" name="sizeId" value="" defaultChecked={selectedSizeId === null} />
                      <span>Todas</span>
                    </label>
                    {sizes.map((size) => (
                      <label key={size.id} className="option-choice">
                        <input
                          type="radio"
                          name="sizeId"
                          value={String(size.id)}
                          defaultChecked={selectedSizeId === size.id}
                        />
                        <span>{size.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="filter-block availability-block">
                  <span>Disponibilidad</span>
                  <div className="availability-group">
                    <label className="availability-choice">
                      <input type="radio" name="availability" value="ALL" defaultChecked={availability === 'ALL'} />
                      <span>Todos</span>
                    </label>
                    <label className="availability-choice">
                      <input type="radio" name="availability" value="IN_STOCK" defaultChecked={availability === 'IN_STOCK'} />
                      <span>Con stock</span>
                    </label>
                    <label className="availability-choice">
                      <input type="radio" name="availability" value="UNDER_ORDER" defaultChecked={availability === 'UNDER_ORDER'} />
                      <span>Bajo pedido</span>
                    </label>
                  </div>
                </div>

                <button type="submit" className="apply-btn">Aplicar filtros</button>
              </div>
            </details>
          </form>
        </aside>

        <div className="catalog-area">
          <div className="catalog-head">
            <p>{totalProducts} resultado(s)</p>
            <MarketplaceCartShortcut className="cart-shortcut" label="Ver pedido" />
          </div>

          {errorMessage ? (
            <div className="catalog-state error">{errorMessage}</div>
          ) : products.length === 0 ? (
            <div className="catalog-state">No encontramos productos con esos filtros.</div>
          ) : (
            <div className="products-grid">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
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
