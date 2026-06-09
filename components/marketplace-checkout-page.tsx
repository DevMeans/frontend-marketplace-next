'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiRequestError, createMarketplaceOrder, getCheckoutPaymentMethods, getStores } from '@/lib/marketplace-api';
import { formatCurrencyPEN } from '@/lib/format';
import { useMarketplaceAuth } from '@/lib/marketplace-auth-context';
import { useMarketplaceCart } from '@/lib/marketplace-cart-context';
import type { MarketplaceCheckoutPaymentMethod, MarketplacePublicStore } from '@/lib/types';

export function MarketplaceCheckoutPageClient() {
  const router = useRouter();
  const auth = useMarketplaceAuth();
  const cart = useMarketplaceCart();
  const autofilledUserIdRef = useRef<number | null>(null);

  const [stores, setStores] = useState<MarketplacePublicStore[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [includeIgv, setIncludeIgv] = useState(true);
  const [igvRate, setIgvRate] = useState(0.18);
  const [paymentMethodsEnabled, setPaymentMethodsEnabled] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<MarketplaceCheckoutPaymentMethod[]>([]);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<number | null>(null);
  const [showGuestRegistrationPrompt, setShowGuestRegistrationPrompt] = useState(false);
  const [guestCheckoutConfirmed, setGuestCheckoutConfirmed] = useState(false);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [ruc, setRuc] = useState('');
  const [note, setNote] = useState('');
  const [deliveryType, setDeliveryType] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const [sourceStoreId, setSourceStoreId] = useState<number | null>(null);
  const [pickupStoreId, setPickupStoreId] = useState<number | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryReference, setDeliveryReference] = useState('');

  const tax = useMemo(
    () => (includeIgv ? cart.subtotal * igvRate : 0),
    [cart.subtotal, includeIgv, igvRate],
  );
  const total = useMemo(
    () => cart.subtotal + tax,
    [cart.subtotal, tax],
  );
  const authDisplayName = useMemo(() => {
    if (!auth.user) {
      return '';
    }

    return `${auth.user.firstName || ''} ${auth.user.lastName || ''}`.trim() || auth.user.email;
  }, [auth.user]);

  useEffect(() => {
    if (!auth.hydrated) {
      return;
    }

    if (!auth.isAuthenticated || !auth.user) {
      return;
    }

    const userId = Number(auth.user.id || 0);
    if (autofilledUserIdRef.current === userId) {
      return;
    }

    autofilledUserIdRef.current = userId;
    const fullName = `${auth.user.firstName || ''} ${auth.user.lastName || ''}`.trim();

    setClientName((current) => current.trim() ? current : fullName);
    setClientPhone((current) => current.trim() ? current : auth.user?.phone || '');
    setClientEmail((current) => current.trim() ? current : auth.user?.email || '');
    setDeliveryAddress((current) => current.trim() ? current : auth.user?.address || '');
  }, [auth.hydrated, auth.isAuthenticated, auth.user]);

  useEffect(() => {
    let active = true;

    const loadStores = async () => {
      setLoadingStores(true);
      try {
        const data = await getStores();
        if (!active) return;
        setStores(data);
        if (data.length > 0) {
          const primaryStoreId = data[0]?.id ?? null;
          setSourceStoreId(primaryStoreId);
          setPickupStoreId(primaryStoreId);
        }
      } finally {
        if (active) {
          setLoadingStores(false);
        }
      }
    };

    void loadStores();
    return () => {
      active = false;
    };
  }, []);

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
          setSelectedPaymentMethodId(null);
          cart.setSelectedPaymentMethodId(null);
          return;
        }

        const selected = Number(cart.selectedPaymentMethodId || 0);
        const resolvedId = methods.some((method) => Number(method.id) === selected)
          ? selected
          : methods[0].id;

        setSelectedPaymentMethodId(resolvedId);
        cart.setSelectedPaymentMethodId(resolvedId);
      } catch {
        if (!active) return;
        setIncludeIgv(true);
        setIgvRate(0.18);
        setPaymentMethodsEnabled(false);
        setPaymentMethods([]);
        setSelectedPaymentMethodId(null);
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

  const selectPaymentMethod = (paymentMethodId: number) => {
    setSelectedPaymentMethodId(paymentMethodId);
    cart.setSelectedPaymentMethodId(paymentMethodId);
  };

  const submitOrder = async (allowGuestCheckout = false) => {
    setErrorMessage('');
    setShowGuestRegistrationPrompt(false);

    if (!auth.isAuthenticated && !guestCheckoutConfirmed && !allowGuestCheckout) {
      setShowGuestRegistrationPrompt(true);
      return;
    }

    if (cart.items.length === 0) {
      setErrorMessage('Tu carrito esta vacio.');
      return;
    }

    if (!clientName.trim()) {
      setErrorMessage('El nombre es obligatorio.');
      return;
    }

    if (!clientPhone.trim()) {
      setErrorMessage('El telefono es obligatorio.');
      return;
    }

    const sourceStoreIdToUse = deliveryType === 'PICKUP'
      ? (pickupStoreId ?? sourceStoreId)
      : sourceStoreId;
    if (!sourceStoreIdToUse) {
      setErrorMessage('No hay tienda configurada para procesar el pedido.');
      return;
    }

    if (deliveryType === 'DELIVERY' && !deliveryAddress.trim()) {
      setErrorMessage('La direccion es obligatoria para delivery.');
      return;
    }

    if (deliveryType === 'PICKUP' && !pickupStoreId) {
      setErrorMessage('Selecciona la tienda de recojo.');
      return;
    }

    if (paymentMethodsEnabled && paymentMethods.length === 0) {
      setErrorMessage('No hay metodos de pago disponibles para este marketplace.');
      return;
    }

    if (paymentMethodsEnabled && !selectedPaymentMethodId) {
      setErrorMessage('Selecciona un metodo de pago.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await createMarketplaceOrder({
        sourceStoreId: sourceStoreIdToUse,
        deliveryType,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: clientEmail.trim() || undefined,
        companyName: companyName.trim() || undefined,
        ruc: ruc.trim() || undefined,
        pickupStoreId: deliveryType === 'PICKUP' ? pickupStoreId ?? undefined : undefined,
        deliveryAddress: deliveryType === 'DELIVERY' ? deliveryAddress.trim() : undefined,
        deliveryReference: deliveryType === 'DELIVERY' ? deliveryReference.trim() || undefined : undefined,
        paymentMethodId: paymentMethodsEnabled ? selectedPaymentMethodId ?? undefined : undefined,
        note: note.trim() || undefined,
        items: cart.items.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          colorName: item.colorName,
          sizeName: item.sizeName,
          displayVariantId: item.displayVariantId,
        })),
      });

      const code = response?.data?.code;
      const preferredPaymentMethod = selectedPaymentMethodId;
      cart.clear();
      cart.setSelectedPaymentMethodId(preferredPaymentMethod);

      if (code) {
        router.push(`/marketplace/order-confirmation/${encodeURIComponent(code)}`);
        return;
      }
      router.push('/marketplace');
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setErrorMessage(error.message || 'No se pudo registrar el pedido.');
      } else {
        setErrorMessage('No se pudo registrar el pedido.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const continueAsGuest = () => {
    setGuestCheckoutConfirmed(true);
    setShowGuestRegistrationPrompt(false);
    void submitOrder(true);
  };

  if (!cart.hydrated || !auth.hydrated) {
    return <div className="catalog-state">Cargando checkout...</div>;
  }

  if (cart.items.length === 0) {
    return (
      <section className="mk-checkout-page">
        <header className="checkout-head">
          <div>
            <Link className="back-link" href="/marketplace/cart">← Volver al carrito</Link>
            <h1>Checkout mayorista</h1>
          </div>
        </header>
        <div className="empty-state">
          No hay items para procesar. Agrega productos antes de continuar.
        </div>
      </section>
    );
  }

  return (
    <section className="mk-checkout-page">
      <header className="checkout-head">
        <div>
          <Link className="back-link" href="/marketplace/cart">← Volver al carrito</Link>
          <h1>Checkout mayorista</h1>
          <p>Tu pedido sera revisado por nuestro equipo. Algunos items pueden quedar sujetos a disponibilidad.</p>
        </div>
      </header>

      <div className="checkout-layout">
        <form
          className="checkout-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submitOrder();
          }}
        >
          <section>
            <h2>Datos del cliente</h2>
            {auth.isAuthenticated ? (
              <div className="checkout-account-notice registered">
                <strong>Hola, {authDisplayName || 'cliente'}.</strong>
                <p>Autocompletamos tus datos para este pedido.</p>
                <Link href="/marketplace/account">Actualizar mi perfil</Link>
              </div>
            ) : (
              <div className="checkout-account-notice guest">
                <strong>No estas registrado.</strong>
                <p>Puedes registrarte aqui para guardar tus datos y revisar tus pedidos.</p>
                <div className="checkout-account-actions">
                  <Link href="/marketplace/auth?mode=register&returnUrl=%2Fmarketplace%2Fcheckout">Registrarte aqui</Link>
                  <Link href="/marketplace/auth?returnUrl=%2Fmarketplace%2Fcheckout">Iniciar sesion</Link>
                </div>
              </div>
            )}
            <label>
              Nombres y apellidos *
              <input type="text" value={clientName} onChange={(event) => setClientName(event.target.value)} />
            </label>
            <label>
              Telefono *
              <input type="text" value={clientPhone} onChange={(event) => setClientPhone(event.target.value)} />
            </label>
            <label>
              Email
              <input type="email" value={clientEmail} onChange={(event) => setClientEmail(event.target.value)} />
            </label>
            <label>
              Empresa
              <input type="text" value={companyName} onChange={(event) => setCompanyName(event.target.value)} />
            </label>
            <label>
              RUC
              <input type="text" value={ruc} onChange={(event) => setRuc(event.target.value)} />
            </label>
          </section>

          <section>
            <h2>Entrega</h2>
            <div className="delivery-switch">
              <button type="button" className={deliveryType === 'PICKUP' ? 'active' : ''} onClick={() => setDeliveryType('PICKUP')}>
                Recojo
              </button>
              <button type="button" className={deliveryType === 'DELIVERY' ? 'active' : ''} onClick={() => setDeliveryType('DELIVERY')}>
                Delivery
              </button>
            </div>

            {loadingStores ? <p className="small-muted">Cargando tiendas...</p> : null}

            {deliveryType === 'PICKUP' ? (
              <label>
                Tienda de recojo *
                <select
                  value={pickupStoreId ?? ''}
                  onChange={(event) => setPickupStoreId(Number(event.target.value) || null)}
                >
                  {stores.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label>
                  Direccion de entrega *
                  <input type="text" value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} />
                </label>
                <label>
                  Referencia
                  <input type="text" value={deliveryReference} onChange={(event) => setDeliveryReference(event.target.value)} />
                </label>
              </>
            )}
          </section>

          {loadingPaymentMethods ? <p className="small-muted">Cargando metodos de pago...</p> : null}
          {paymentMethodsEnabled ? (
            <section>
              <h2>Metodo de pago</h2>
              {paymentMethods.length === 0 ? (
                <p className="small-muted">No hay metodos de pago disponibles por ahora.</p>
              ) : (
                <div className="payment-method-list">
                  {paymentMethods.map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      className={`payment-method-pill ${Number(selectedPaymentMethodId) === Number(method.id) ? 'active' : ''}`}
                      onClick={() => selectPaymentMethod(method.id)}
                    >
                      {method.name}
                    </button>
                  ))}
                </div>
              )}
            </section>
          ) : null}

          <section>
            <h2>Observaciones</h2>
            <label>
              Nota del pedido
              <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
            </label>
          </section>

          {showGuestRegistrationPrompt ? (
            <div className="guest-register-prompt">
              <p>
                Aun no inicias sesion en marketplace. Te sugerimos registrarte para guardar tu historial y ver solo tus pedidos.
              </p>
              <div className="guest-register-actions">
                <Link
                  href="/marketplace/auth?returnUrl=%2Fmarketplace%2Fcheckout"
                  className="btn-register"
                >
                  Si, registrarme
                </Link>
                <button type="button" className="btn-guest" onClick={continueAsGuest}>
                  No, continuar compra
                </button>
              </div>
            </div>
          ) : null}

          {errorMessage ? <p className="error-msg">{errorMessage}</p> : null}

          <button type="submit" className="confirm-btn" disabled={submitting}>
            {submitting ? 'Registrando...' : 'Confirmar pedido'}
          </button>
        </form>

        <aside className="summary-panel">
          <h3>Resumen de pedido</h3>
          <div className="summary-list">
            {cart.items.map((item) => (
              <div key={item.cartKey} className="summary-item">
                <strong>{item.productName}</strong>
                <p>{item.colorName} / {item.sizeName}</p>
                <p>{item.quantity} x {formatCurrencyPEN(item.unitPrice)}</p>
              </div>
            ))}
          </div>
          <div className="summary-total">
            <div><span>Subtotal</span><strong>{formatCurrencyPEN(cart.subtotal)}</strong></div>
            {includeIgv ? (
              <div><span>IGV ({Math.round(igvRate * 100)}%)</span><strong>{formatCurrencyPEN(tax)}</strong></div>
            ) : null}
            <div className="total"><span>Total</span><strong>{formatCurrencyPEN(total)}</strong></div>
          </div>
        </aside>
      </div>
    </section>
  );
}
