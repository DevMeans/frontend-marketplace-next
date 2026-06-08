'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ColorSwatch } from '@/components/color-swatch';
import { MarketplaceImage } from '@/components/marketplace-image';
import { useMarketplaceCart } from '@/lib/marketplace-cart-context';
import { formatCurrencyPEN } from '@/lib/format';
import { buildProductImageAlt } from '@/lib/seo';
import type { MarketplaceCatalogProduct, MarketplaceProductVariant } from '@/lib/types';

interface ProductDetailPurchaseProps {
  product: MarketplaceCatalogProduct;
}

interface ColorOption {
  name: string;
  hex?: string | null;
}

interface ColorImageOption extends ColorOption {
  imageUrl: string;
}

function getColorName(variant: MarketplaceProductVariant): string {
  return String(variant?.color?.name || 'Unico');
}

function getSizeName(variant: MarketplaceProductVariant): string {
  return String(variant?.size?.name || 'Unica');
}

function getVariantAvailabilityLabel(variant: MarketplaceProductVariant): string {
  const availableStock = Number(variant?.availableStock || 0);
  if (availableStock <= 0) {
    return 'Sujeto a disponibilidad';
  }
  if (availableStock < 3) {
    return 'Por agotarse';
  }
  return 'Disponible';
}

export function ProductDetailPurchase({ product }: ProductDetailPurchaseProps) {
  const router = useRouter();
  const cart = useMarketplaceCart();
  const [errorMessage, setErrorMessage] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedColorName, setSelectedColorName] = useState<string | null>(null);
  const [selectedSizeName, setSelectedSizeName] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [isClient, setIsClient] = useState(false);

  const variants = product.variants || [];
  const isSingleSelectionProduct = useMemo(
    () =>
      variants.length > 0 &&
      variants.every((variant) => Boolean(variant?.isSimpleVariant) || Boolean(variant?.isSizeOnlyVariant)),
    [variants],
  );

  const colorOptions = useMemo<ColorOption[]>(() => {
    if (Array.isArray(product.colors) && product.colors.length > 0) {
      return product.colors.map((color) => ({
        name: String(color?.name || 'Unico'),
        hex: color?.hex ?? null,
      }));
    }

    const map = new Map<string, ColorOption>();
    for (const variant of variants) {
      const name = getColorName(variant);
      if (!map.has(name)) {
        map.set(name, {
          name,
          hex: variant.color?.hex ?? null,
        });
      }
    }
    return Array.from(map.values());
  }, [product.colors, variants]);

  const sizesByColor = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const variant of variants) {
      const colorName = getColorName(variant);
      const size = getSizeName(variant);
      const list = map.get(colorName) || [];
      if (!list.includes(size)) {
        list.push(size);
        map.set(colorName, list);
      }
    }

    for (const [key, list] of map.entries()) {
      list.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      map.set(key, list);
    }

    return map;
  }, [variants]);

  const sizeOptions = useMemo(() => {
    if (!selectedColorName) {
      const all = new Set<string>();
      for (const variant of variants) {
        all.add(getSizeName(variant));
      }
      return Array.from(all).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    }
    return [...(sizesByColor.get(selectedColorName) || [])];
  }, [selectedColorName, sizesByColor, variants]);

  const hasSizeDimension = useMemo(() => {
    const normalizedSizes = new Set(
      variants.map((variant) => getSizeName(variant).trim().toLowerCase()),
    );
    if (normalizedSizes.size === 0) {
      return false;
    }
    return normalizedSizes.size > 1 || !normalizedSizes.has('unica');
  }, [variants]);

  const colorPreviewByName = useMemo(() => {
    const map = new Map<string, string>();

    for (const variant of variants) {
      const colorName = getColorName(variant);
      const imageUrl = String(variant?.imageUrl || '').trim();
      if (!map.has(colorName) && imageUrl) {
        map.set(colorName, imageUrl);
      }
    }

    return map;
  }, [variants]);

  const colorImageOptions = useMemo<ColorImageOption[]>(
    () =>
      colorOptions.map((option) => ({
        ...option,
        imageUrl: colorPreviewByName.get(option.name) || '',
      })),
    [colorOptions, colorPreviewByName],
  );

  const drawerVariants = useMemo(
    () =>
      variants
        .filter((variant) => {
          if (selectedColorName && getColorName(variant) !== selectedColorName) return false;
          return true;
        })
        .sort((a, b) => {
          const colorSort = getColorName(a).localeCompare(getColorName(b));
          if (colorSort !== 0) return colorSort;
          return getSizeName(a).localeCompare(getSizeName(b), undefined, { numeric: true });
        }),
    [selectedColorName, variants],
  );

  const selectedVariant = useMemo(() => {
    return (
      variants.find((variant) => {
        if (selectedColorName && getColorName(variant) !== selectedColorName) return false;
        if (hasSizeDimension && selectedSizeName && getSizeName(variant) !== selectedSizeName) return false;
        return true;
      }) || null
    );
  }, [hasSizeDimension, selectedColorName, selectedSizeName, variants]);

  const totalUnits = useMemo(
    () => Object.values(quantities).reduce((sum, qty) => sum + Number(qty || 0), 0),
    [quantities],
  );

  const subtotal = useMemo(
    () =>
      variants.reduce((sum, variant) => {
        const qty = Number(quantities[variant.id] || 0);
        return sum + qty * Number(variant.price || 0);
      }, 0),
    [quantities, variants],
  );

  const drawerSubtotal = subtotal;

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!selectedColorName && colorOptions.length > 0) {
      setSelectedColorName(colorOptions[0].name);
    }
  }, [colorOptions, selectedColorName]);

  useEffect(() => {
    if (!hasSizeDimension) {
      if (selectedSizeName !== null) {
        setSelectedSizeName(null);
      }
      return;
    }

    if (!selectedColorName) {
      return;
    }
    const sizes = sizesByColor.get(selectedColorName) || [];
    if (sizes.length === 0) {
      if (selectedSizeName) {
        setSelectedSizeName(null);
      }
      return;
    }
    if (!selectedSizeName || !sizes.includes(selectedSizeName)) {
      setSelectedSizeName(sizes[0]);
    }
  }, [hasSizeDimension, selectedColorName, selectedSizeName, sizesByColor]);

  useEffect(() => {
    if (!drawerOpen) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const setVariantQty = (variantId: number, value: number) => {
    const sanitized = Math.max(0, Math.floor(Number(value || 0)));
    setQuantities((current) => {
      const next = { ...current };
      if (sanitized < 1) {
        delete next[variantId];
        return next;
      }

      if (isSingleSelectionProduct) {
        for (const key of Object.keys(next)) {
          if (Number(key) !== Number(variantId)) {
            delete next[Number(key)];
          }
        }
      }

      next[variantId] = sanitized;
      return next;
    });
  };

  const incrementVariant = (variantId: number) => {
    setVariantQty(variantId, Number(quantities[variantId] || 0) + 1);
  };

  const decrementVariant = (variantId: number) => {
    setVariantQty(variantId, Number(quantities[variantId] || 0) - 1);
  };

  const getColorPreviewImage = (colorName: string): string => {
    return String(colorPreviewByName.get(colorName) || '');
  };

  const drawerSelectedColorName = selectedColorName || colorOptions[0]?.name || 'Unico';
  const drawerSelectedColorImage = getColorPreviewImage(drawerSelectedColorName);
  const drawerSelectedColorHex = colorOptions.find((option) => option.name === drawerSelectedColorName)?.hex || null;

  const selectColor = (colorName: string, openDrawer = true) => {
    setSelectedColorName(colorName);
    if (hasSizeDimension) {
      const sizes = sizesByColor.get(colorName) || [];
      if (sizes.length > 0 && (!selectedSizeName || !sizes.includes(selectedSizeName))) {
        setSelectedSizeName(sizes[0]);
      }
    }
    if (openDrawer) {
      setDrawerOpen(true);
    }
  };

  const selectSize = (sizeName: string, openDrawer = true) => {
    setSelectedSizeName(sizeName);
    if (openDrawer) {
      setDrawerOpen(true);
    }
  };

  const getTierPrice = (tier: 'starter' | 'business' | 'bulk'): number => {
    const min = Number(product.minPrice || 0);
    const max = Number(product.maxPrice || min);
    if (tier === 'starter') return max;
    if (tier === 'business') return Number(((max + min) / 2).toFixed(2));
    return min;
  };

  const addSelectionToCart = () => {
    let selections = variants
      .map((variant) => ({ variant, quantity: Number(quantities[variant.id] || 0) }))
      .filter((entry) => entry.quantity > 0);

    if (isSingleSelectionProduct && selections.length > 1) {
      const selectedVariantId = Number(selectedVariant?.id || 0);
      const selectedEntry = selections.find((entry) => Number(entry.variant.id) === selectedVariantId);
      selections = [selectedEntry || selections[0]];
    }

    if (!selections.length) {
      setErrorMessage('Selecciona al menos una variante con cantidad mayor a 0.');
      return;
    }

    cart.addVariants(product, selections);
    setErrorMessage('');
    setDrawerOpen(false);
    setQuantities({});
    router.push('/marketplace/cart');
  };

  const showColorImageSection = !hasSizeDimension && colorOptions.length > 0;

  return (
    <>
      <section className="purchase-panel alibaba-panel">
        <div className="variants-head">
          <h2>Elige tu pedido</h2>
          <button type="button" className="open-drawer-link" onClick={() => setDrawerOpen(true)}>
            Cantidades
          </button>
        </div>

        {showColorImageSection ? (
          <div className="color-image-section">
            <p className="color-image-title">
              <strong>Color:</strong> {selectedColorName || colorOptions[0]?.name || 'Unico'}
            </p>
            <div className="color-image-row">
              {colorImageOptions.map((option) => (
                <button
                  key={option.name}
                  type="button"
                  className={`color-image-btn ${selectedColorName === option.name ? 'active' : ''}`}
                  onClick={() => selectColor(option.name)}
                >
                  <span className="color-image-name">{option.name}</span>
                  {option.imageUrl ? (
                    <MarketplaceImage
                      src={option.imageUrl}
                      alt={buildProductImageAlt(product.name, `color ${option.name}`)}
                      width={64}
                      height={64}
                      sizes="64px"
                      loading="lazy"
                    />
                  ) : (
                    <span className="color-image-fallback">
                      <ColorSwatch
                        className="color-image-swatch"
                        hex={option.hex}
                        label={`Color ${option.name}`}
                        showCode
                      />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="option-group">
            <p>Color:</p>
            <div className="option-row">
              {colorImageOptions.map((option) => (
                <button
                  key={option.name}
                  type="button"
                  className={`option-chip ${selectedColorName === option.name ? 'active' : ''}`}
                  onClick={() => selectColor(option.name)}
                >
                  {option.imageUrl ? (
                    <MarketplaceImage
                      className="option-chip-thumb"
                      src={option.imageUrl}
                      alt={buildProductImageAlt(product.name, `color ${option.name}`)}
                      width={28}
                      height={28}
                      sizes="28px"
                      loading="lazy"
                    />
                  ) : (
                    <ColorSwatch className="option-chip-swatch" hex={option.hex} label={`Color ${option.name}`} />
                  )}
                  {option.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {hasSizeDimension ? (
          <div className="option-group">
            <p>Talla:</p>
            <div className="option-row">
              {sizeOptions.map((sizeName) => (
                <button
                  key={sizeName}
                  type="button"
                  className={`size-chip ${selectedSizeName === sizeName ? 'active' : ''}`}
                  onClick={() => selectSize(sizeName)}
                >
                  {sizeName}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <p className="selection-hint">
          {hasSizeDimension
            ? 'Toca un color o talla para elegir cantidades.'
            : 'Toca un color para elegir cantidades.'}
        </p>

        <footer className="summary-footer">
          <div>
            <p>
              Unidades seleccionadas: <strong>{totalUnits}</strong>
            </p>
            <p>
              Subtotal estimado: <strong>{formatCurrencyPEN(subtotal)}</strong>
            </p>
            {errorMessage ? <p className="purchase-error">{errorMessage}</p> : null}
          </div>
          <div className="summary-actions">
            <button type="button" className="btn-outline" onClick={() => setDrawerOpen(true)}>
              Elegir cantidades
            </button>
            <button type="button" className="btn-primary" onClick={addSelectionToCart}>
              Agregar al pedido
            </button>
          </div>
        </footer>
      </section>

      {isClient
        ? createPortal(
            <>
              {drawerOpen ? (
                <button
                  type="button"
                  className="drawer-backdrop"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Cerrar selector"
                />
              ) : null}

              {drawerOpen ? (
                <div className="drawer-floating-preview" aria-live="polite">
                  {drawerSelectedColorImage ? (
                    <MarketplaceImage
                      src={drawerSelectedColorImage}
                      alt={buildProductImageAlt(product.name, `preview color ${drawerSelectedColorName}`)}
                      width={390}
                      height={520}
                      sizes="390px"
                      loading="lazy"
                    />
                  ) : (
                    <ColorSwatch
                      className="drawer-floating-swatch"
                      hex={drawerSelectedColorHex}
                      label={`Color ${drawerSelectedColorName}`}
                      showCode
                    />
                  )}
                  <p>
                    Color: <strong>{drawerSelectedColorName}</strong>
                  </p>
                </div>
              ) : null}

              <aside className={`variant-drawer ${drawerOpen ? 'open' : ''}`}>
                <header className="drawer-head">
                  <div>
                    <h3>Elige cantidades</h3>
                    <p>
                      {selectedColorName || 'Todos los colores'}
                      {hasSizeDimension ? ` - ${selectedSizeName || 'Todas las tallas'}` : ''}
                    </p>
                  </div>
                  <button type="button" className="drawer-close" onClick={() => setDrawerOpen(false)} aria-label="Cerrar">
                    &times;
                  </button>
                </header>

                <div className="drawer-price-tiers">
                  <div>
                    <small>2 - 19 und.</small>
                    <strong>{formatCurrencyPEN(getTierPrice('starter'))}</strong>
                  </div>
                  <div>
                    <small>20 - 99 und.</small>
                    <strong>{formatCurrencyPEN(getTierPrice('business'))}</strong>
                  </div>
                  <div>
                    <small>100+ und.</small>
                    <strong>{formatCurrencyPEN(getTierPrice('bulk'))}</strong>
                  </div>
                </div>

                <div className="drawer-selection">
                  <div className="drawer-selection-head drawer-color-head">
                    <strong>
                      Color: <span>{drawerSelectedColorName}</span>
                    </strong>
                  </div>
                  <div className="drawer-color-row">
                    {colorOptions.map((option) => {
                      const previewImage = getColorPreviewImage(option.name);
                      return (
                        <button
                          key={option.name}
                          type="button"
                          className={`drawer-color-btn ${selectedColorName === option.name ? 'active' : ''}`}
                          onClick={() => selectColor(option.name, false)}
                          title={option.name}
                          aria-label={`Color ${option.name}`}
                        >
                          {previewImage ? (
                            <MarketplaceImage
                              src={previewImage}
                              alt={buildProductImageAlt(product.name, `color ${option.name}`)}
                              width={64}
                              height={64}
                              sizes="64px"
                              loading="lazy"
                            />
                          ) : (
                            <ColorSwatch className="drawer-color-swatch" hex={option.hex} label={`Color ${option.name}`} />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {hasSizeDimension ? (
                    <div className="drawer-selection-head drawer-size-head">
                      <strong>Talla</strong>
                      <span>Guia de tallas</span>
                    </div>
                  ) : null}
                </div>

                <div className="drawer-list">
                  {drawerVariants.length === 0 ? (
                    <p className="drawer-empty">No hay variantes para la combinacion seleccionada.</p>
                  ) : (
                    drawerVariants.map((variant) => (
                      <article
                        key={variant.id}
                        className={`drawer-item ${selectedSizeName === getSizeName(variant) ? 'active' : ''} ${hasSizeDimension ? '' : 'no-size'}`}
                      >
                        {hasSizeDimension ? (
                          <button
                            type="button"
                            className={`drawer-size-chip ${selectedSizeName === getSizeName(variant) ? 'active' : ''}`}
                            onClick={() => selectSize(getSizeName(variant), false)}
                          >
                            {getSizeName(variant)}
                          </button>
                        ) : null}
                        <div className="drawer-item-price">{formatCurrencyPEN(variant.price)}</div>
                        <div className="qty-stepper">
                          <button type="button" onClick={() => decrementVariant(variant.id)}>-</button>
                          <input
                            type="number"
                            min={0}
                            value={Number(quantities[variant.id] || 0)}
                            onChange={(event) => setVariantQty(variant.id, Number(event.target.value))}
                          />
                          <button type="button" onClick={() => incrementVariant(variant.id)}>+</button>
                        </div>
                        <p className="drawer-item-status">{getVariantAvailabilityLabel(variant)}</p>
                      </article>
                    ))
                  )}
                </div>

                <footer className="drawer-foot">
                  <div>
                    <p>Total antes de impuestos</p>
                    <strong>{formatCurrencyPEN(drawerSubtotal)}</strong>
                  </div>
                  <button type="button" className="btn-primary" onClick={addSelectionToCart}>
                    Agregar al pedido
                  </button>
                </footer>
              </aside>
            </>,
            document.body,
          )
        : null}
    </>
  );
}

