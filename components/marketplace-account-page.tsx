'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ApiRequestError,
  getOrderByCode,
  listMyOrdersAuthenticated,
} from '@/lib/marketplace-api';
import { formatCurrencyPEN } from '@/lib/format';
import { useMarketplaceAuth } from '@/lib/marketplace-auth-context';
import type { MarketplaceMyOrderSummary, MarketplaceOrderSummary } from '@/lib/types';

type AccountView = 'profile' | 'orders';

export function MarketplaceAccountPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useMarketplaceAuth();
  const openedQueryOrderCodeRef = useRef<string | null>(null);

  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [orders, setOrders] = useState<MarketplaceMyOrderSummary[]>([]);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<MarketplaceOrderSummary | null>(null);
  const [selectedOrderCode, setSelectedOrderCode] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [accountView, setAccountView] = useState<AccountView>(() => (
    searchParams.get('code') ? 'orders' : 'profile'
  ));

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    if (!query) return orders;
    return orders.filter((order) => {
      return (
        String(order.code || '').toLowerCase().includes(query) ||
        String(order.publicStatus || '').toLowerCase().includes(query) ||
        String(order.status || '').toLowerCase().includes(query)
      );
    });
  }, [orderSearch, orders]);
  const queryOrderCode = String(searchParams.get('code') || '').trim().toUpperCase();

  useEffect(() => {
    if (!auth.hydrated) {
      return;
    }

    if (!auth.isAuthenticated) {
      router.push('/marketplace/auth?returnUrl=%2Fmarketplace%2Faccount');
      return;
    }

    if (auth.user) {
      setFirstName(auth.user.firstName || '');
      setLastName(auth.user.lastName || '');
      setPhone(auth.user.phone || '');
      setAddress(auth.user.address || '');
    }
  }, [auth.hydrated, auth.isAuthenticated, auth.user, router]);

  useEffect(() => {
    const token = auth.token;
    if (!auth.hydrated || !auth.isAuthenticated || !token) {
      return;
    }

    const loadOrders = async () => {
      setLoadingOrders(true);
      setErrorMessage('');
      try {
        const data = await listMyOrdersAuthenticated(token);
        setOrders(data);
      } catch (error) {
        if (error instanceof ApiRequestError) {
          setErrorMessage(error.message || 'No se pudieron cargar tus pedidos.');
        } else {
          setErrorMessage('No se pudieron cargar tus pedidos.');
        }
      } finally {
        setLoadingOrders(false);
      }
    };

    void loadOrders();
  }, [auth.hydrated, auth.isAuthenticated, auth.token]);

  useEffect(() => {
    if (!auth.isAuthenticated || !auth.token) {
      return;
    }
    if (!queryOrderCode) {
      openedQueryOrderCodeRef.current = null;
      return;
    }
    if (openedQueryOrderCodeRef.current === queryOrderCode) {
      return;
    }

    openedQueryOrderCodeRef.current = queryOrderCode;
    setAccountView('orders');
    void openOrderDetail(queryOrderCode, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.isAuthenticated, auth.token, queryOrderCode]);

  const saveProfile = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      setErrorMessage('Nombre, apellido y telefono son obligatorios.');
      return;
    }

    setSavingProfile(true);
    try {
      await auth.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        address: address.trim() || null,
      });
      setSuccessMessage('Perfil actualizado correctamente.');
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setErrorMessage(error.message || 'No se pudo actualizar el perfil.');
      } else if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('No se pudo actualizar el perfil.');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const openOrderDetail = async (orderCode: string, syncUrl = true) => {
    const normalizedCode = String(orderCode || '').trim().toUpperCase();
    if (!normalizedCode) {
      return;
    }

    if (selectedOrderDetail?.code === normalizedCode && selectedOrderCode === normalizedCode) {
      setAccountView('orders');
      return;
    }

    setAccountView('orders');
    setLoadingDetail(true);
    setErrorMessage('');
    try {
      const detail = await getOrderByCode(normalizedCode);
      setSelectedOrderDetail(detail);
      setSelectedOrderCode(normalizedCode);
      if (syncUrl && queryOrderCode !== normalizedCode) {
        router.replace(`/marketplace/account?code=${encodeURIComponent(normalizedCode)}`);
      }
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setErrorMessage(error.message || 'No se pudo cargar el detalle del pedido.');
      } else {
        setErrorMessage('No se pudo cargar el detalle del pedido.');
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeOrderDetail = () => {
    setSelectedOrderDetail(null);
    setSelectedOrderCode(null);
    router.replace('/marketplace/account');
  };

  const showProfileView = () => {
    setAccountView('profile');
    setSelectedOrderDetail(null);
    setSelectedOrderCode(null);
    openedQueryOrderCodeRef.current = null;
    if (queryOrderCode) {
      router.replace('/marketplace/account');
    }
  };

  const showOrdersView = () => {
    setAccountView('orders');
  };

  if (!auth.hydrated) {
    return <div className="catalog-state">Cargando cuenta...</div>;
  }

  if (!auth.isAuthenticated) {
    return <div className="catalog-state">Redirigiendo a autenticacion...</div>;
  }

  return (
    <section className="mk-account-page">
      <header className="account-head">
        <div>
          <Link className="back-link" href="/marketplace">Volver al marketplace</Link>
          <h1>Mi cuenta</h1>
          <p>Gestiona tu perfil y revisa tus pedidos mayoristas.</p>
        </div>
      </header>

      <div className="account-view-tabs" role="tablist" aria-label="Secciones de mi cuenta">
        <button
          type="button"
          className={accountView === 'profile' ? 'active' : ''}
          onClick={showProfileView}
        >
          Perfil
        </button>
        <button
          type="button"
          className={accountView === 'orders' ? 'active' : ''}
          onClick={showOrdersView}
        >
          Mis pedidos
        </button>
      </div>

      <div className="account-view-panel">
        {accountView === 'profile' ? (
          <section className="account-card">
            <h2>Perfil</h2>
            <label>
              Nombres
              <input type="text" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
            </label>
            <label>
              Apellidos
              <input type="text" value={lastName} onChange={(event) => setLastName(event.target.value)} />
            </label>
            <label>
              Email
              <input type="email" value={auth.user?.email || ''} disabled />
            </label>
            <label>
              Telefono
              <input type="text" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <label>
              Direccion
              <input type="text" value={address} onChange={(event) => setAddress(event.target.value)} />
            </label>

            {successMessage ? <p className="success-msg">{successMessage}</p> : null}
            {errorMessage ? <p className="error-msg">{errorMessage}</p> : null}

            <button type="button" className="btn-primary" onClick={saveProfile} disabled={savingProfile}>
              {savingProfile ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </section>
        ) : (
          <>
            <section className="account-card">
              <h2>Mis pedidos</h2>
              <label>
                Buscar por codigo o estado
                <input type="text" value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} />
              </label>

              {loadingOrders ? <p className="small-muted">Cargando pedidos...</p> : null}
              {!loadingOrders && filteredOrders.length === 0 ? (
                <p className="small-muted">No tienes pedidos registrados con tu cuenta.</p>
              ) : null}
              {errorMessage ? <p className="error-msg">{errorMessage}</p> : null}

              <div className="orders-list">
                {filteredOrders.map((order) => (
                  <button
                    key={order.code}
                    type="button"
                    className={`order-row ${selectedOrderCode === order.code ? 'active' : ''}`}
                    onClick={() => void openOrderDetail(order.code)}
                  >
                    <div className="order-main">
                      <strong>{order.code}</strong>
                      <p>{order.publicStatus}</p>
                    </div>
                    <div className="order-meta">
                      <span>{new Date(order.createdAt).toLocaleString('es-PE')}</span>
                      <span>Total: {formatCurrencyPEN(order.totals.total)}</span>
                      <span className={order.hasPending ? 'pending' : ''}>Pendiente: {order.pendingUnits}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {selectedOrderDetail ? (
              <section className="order-detail-card">
                <div className="order-detail-head">
                  <h2>Detalle de pedido {selectedOrderDetail.code}</h2>
                  <button type="button" className="btn-outline" onClick={closeOrderDetail}>
                    Cerrar
                  </button>
                </div>
                {loadingDetail && !selectedOrderDetail ? <p className="small-muted">Cargando detalle...</p> : null}
                <p>Estado: <strong>{selectedOrderDetail.publicStatus}</strong></p>
                <p>{selectedOrderDetail.reviewMessage}</p>
                <div className="detail-items">
                  {selectedOrderDetail.items.map((item) => (
                    <article key={`${item.productName}-${item.colorName}-${item.sizeName}`} className="detail-item">
                      <strong>{item.productName}</strong>
                      <p>{item.colorName} / {item.sizeName}</p>
                      <p>Solicitado: {item.requestedQuantity} - Reservado: {item.reservedQuantity} - Pendiente: {item.pendingQuantity}</p>
                      <p>Subtotal: {formatCurrencyPEN(item.subtotal)}</p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
