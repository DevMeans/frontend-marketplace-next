'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatCurrencyPEN } from '@/lib/format';
import { getCheckoutPaymentMethods } from '@/lib/marketplace-api';
import { useMarketplaceCart } from '@/lib/marketplace-cart-context';
import type { MarketplaceCartItem, MarketplaceCheckoutPaymentMethod } from '@/lib/types';
import { MarketplaceImage } from '@/components/marketplace-image';

interface GroupedCartProduct {
  productId: number;
  productName: string;
  productImageUrl?: string | null;
  items: MarketplaceCartItem[];
}

function hasPendingConfirmation(item: MarketplaceCartItem): boolean {
  return Number(item.quantity || 0) > Number(item.availableStock || 0);
}

function getAvailabilityMessage(item: MarketplaceCartItem): string {
  if (hasPendingConfirmation(item)) {
    return 'Cantidad sujeta a confirmacion';
  }

  const availableStock = Number(item.availableStock || 0);
  if (availableStock > 0 && availableStock < 3) {
    return 'Por agotarse';
  }

  return 'Disponible para reserva inmediata';
}

export function MarketplaceCartPageClient() {
  const router = useRouter();
  const cart = useMarketplaceCart();
  const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(false);
  const [paymentMethodsEnabled, setPaymentMethodsEnabled] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<MarketplaceCheckoutPaymentMethod[]>([]);
  const [includeIgv, setIncludeIgv] = useState(true);
  const [igvRate, setIgvRate] = useState(0.18);

  const groupedProducts = useMemo(() => {
    const groups = new Map<number, GroupedCartProduct>();
    for (const item of cart.items) {
      const current = groups.get(item.productId) || {
        productId: item.productId,
        productName: item.productName,
        productImageUrl: item.productImageUrl,
        items: [],
      };
      current.items.push(item);
      groups.set(item.productId, current);
    }
    return Array.from(groups.values());
  }, [cart.items]);

  const tax = useMemo(
    () => (includeIgv ? cart.subtotal * igvRate : 0),
    [cart.subtotal, igvRate, includeIgv],
  );
  const total = useMemo(
    () => cart.subtotal + tax,
    [cart.subtotal, tax],
  );

  useEffect(() => {
    let active = true;

    const loadPaymentMethods = async () => {
      setLoadingPaymentMethods(true);
      try {
        const config = await getCheckoutPaymentMethods();
        if (!active) return;

        setPaymentMethodsEnabled(config.enabled === true);
        setIncludeIgv(config.includeIgv !== false);
        setIgvRate(Number(config.igvRate || 0.18));
        const methods = Array.isArray(config.methods) ? config.methods : [];
        setPaymentMethods(methods);

        if (!(config.enabled === true) || methods.length === 0) {
          cart.setSelectedPaymentMethodId(null);
          return;
        }

        const selected = Number(cart.selectedPaymentMethodId || 0);
        const stillExists = methods.some((method) => Number(method.id) === selected);
        if (!stillExists) {
          cart.setSelectedPaymentMethodId(methods[0].id);
        }
      } catch {
        if (!active) return;
        setPaymentMethodsEnabled(false);
        setIncludeIgv(true);
        setIgvRate(0.18);
        setPaymentMethods([]);
      } finally {
        if (active) {
          setLoadingPaymentMethods(false);
        }
      }
    };

    void loadPaymentMethods();
    return () => {
      active = false;
    };
  }, [cart.selectedPaymentMethodId, cart.setSelectedPaymentMethodId]);

  if (!cart.hydrated) {
    return <div className="catalog-state">Cargando carrito...</div>;
  }

  return (
    <section className="mk-cart-page">
      <header className="cart-head">
        <div>
          <Link className="back-link" href="/marketplace">Seguir comprando</Link>
          <h1>Carrito mayorista</h1>
          <p>Revisa tus variantes y cantidades solicitadas antes del checkout.</p>
        </div>
        <button
          type="button"
          className="btn-outline"
          onClick={() => cart.clear()}
          disabled={cart.items.length === 0}
        >
          Vaciar carrito
        </button>
      </header>

      {cart.items.length === 0 ? (
        <div className="empty-state">
          Tu carrito esta vacio. Agrega productos desde el marketplace.
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-groups">
            {groupedProducts.map((group) => (
              <article key={group.productId} className="product-group">
                <header className="product-group-head">
                  <div className="cart-product-thumb">
                    {group.productImageUrl ? (
                      <MarketplaceImage
                        src={group.productImageUrl}
                        alt={group.productName}
                        width={92}
                        height={112}
                        sizes="92px"
                      />
                    ) : (
                      <span>{group.productName.slice(0, 1)}</span>
                    )}
                  </div>
                  <div>
                    <h2>{group.productName}</h2>
                    <p>{group.items.length} variante(s) en pedido</p>
                  </div>
                </header>
                <div className="cart-table-head" aria-hidden="true">
                  <span className="cart-table-variant-head">Variante</span>
                  <span>Disponibilidad</span>
                  <span>Precio</span>
                  <span>Cantidad</span>
                  <span>Importe</span>
                  <span></span>
                </div>
                <div className="items-list">
                  {group.items.map((item) => (
                    <div key={item.cartKey} className="item-row">
                      <div className="variant-meta">
                        <div className="cart-variant-thumb">
                          {item.variantImageUrl || item.productImageUrl || group.productImageUrl ? (
                            <MarketplaceImage
                              src={item.variantImageUrl || item.productImageUrl || group.productImageUrl || ''}
                              alt={`${group.productName} ${item.colorName} ${item.sizeName}`}
                              width={54}
                              height={64}
                              sizes="54px"
                            />
                          ) : (
                            <span>{item.colorName.slice(0, 1)}</span>
                          )}
                        </div>
                        <div className="variant-text">
                          <strong>{item.colorName} / {item.sizeName}</strong>
                        </div>
                      </div>

                      <p className={`pending ${hasPendingConfirmation(item) ? 'has-pending' : ''}`}>
                        {getAvailabilityMessage(item)}
                      </p>

                      <div className="cart-price-cell">
                        <span>Precio</span>
                        <p>{formatCurrencyPEN(item.unitPrice)}</p>
                      </div>

                      <div className="item-actions">
                        <label htmlFor={`cart-qty-${item.cartKey}`}>Cantidad</label>
                        <input
                          id={`cart-qty-${item.cartKey}`}
                          type="number"
                          min={0}
                          value={item.quantity}
                          onChange={(event) => cart.updateQuantity(item.cartKey, Number(event.target.value))}
                        />
                      </div>

                      <div className="cart-total-cell">
                        <span>Importe</span>
                        <p className="line-total">
                          {formatCurrencyPEN(item.quantity * item.unitPrice)}
                        </p>
                      </div>

                      <button type="button" className="remove-line-btn" onClick={() => cart.removeVariant(item.cartKey)}>
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <aside className="summary-panel">
            <h3>Resumen</h3>
            {loadingPaymentMethods ? <p className="small-muted">Cargando metodos de pago...</p> : null}
            {paymentMethodsEnabled ? (
              <div className="payment-method-block">
                <p className="payment-title">Metodo de pago</p>
                {paymentMethods.length === 0 ? (
                  <p className="payment-empty">No hay metodos de pago disponibles por ahora.</p>
                ) : (
                  <div className="payment-list">
                    {paymentMethods.map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        className={`payment-pill ${Number(cart.selectedPaymentMethodId) === Number(method.id) ? 'active' : ''}`}
                        onClick={() => cart.setSelectedPaymentMethodId(method.id)}
                      >
                        {method.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="summary-line">
              <span>Unidades</span>
              <strong>{cart.totalUnits}</strong>
            </div>
            <div className="summary-line">
              <span>Subtotal</span>
              <strong>{formatCurrencyPEN(cart.subtotal)}</strong>
            </div>
            {includeIgv ? (
              <div className="summary-line">
                <span>IGV ({Math.round(igvRate * 100)}%)</span>
                <strong>{formatCurrencyPEN(tax)}</strong>
              </div>
            ) : null}
            <div className="summary-line total">
              <span>Total</span>
              <strong>{formatCurrencyPEN(total)}</strong>
            </div>
            <p className={`pending-banner ${cart.pendingUnits > 0 ? 'show' : ''}`}>
              Parte del pedido quedara sujeta a confirmacion de stock.
            </p>
            <button
              type="button"
              className="checkout-btn"
              onClick={() => router.push('/marketplace/checkout')}
            >
              Continuar a checkout
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}
