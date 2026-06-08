'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ApiRequestError,
  getOrderByCode,
  listMyOrders,
  listMyOrdersAuthenticated,
  trackOrder,
} from '@/lib/marketplace-api';
import { formatCurrencyPEN } from '@/lib/format';
import { useMarketplaceAuth } from '@/lib/marketplace-auth-context';
import type {
  MarketplaceMyOrderSummary,
  MarketplaceOrderSummary,
  MarketplaceTrackResponse,
} from '@/lib/types';

type OrderDetailView = {
  code: string;
  status: string;
  publicStatus: string;
  createdAt: string;
  reviewMessage: string;
  clientName?: string;
  clientPhone?: string;
  totals?: {
    subtotal: number;
    tax: number;
    total: number;
  };
  items: Array<{
    productName: string;
    colorName: string;
    sizeName: string;
    requestedQuantity: number;
    reservedQuantity: number;
    pendingQuantity: number;
    unitPrice?: number;
    subtotal?: number;
  }>;
};

function mapTrackToDetailView(order: MarketplaceTrackResponse): OrderDetailView {
  return {
    code: order.code,
    status: order.status,
    publicStatus: order.publicStatus,
    createdAt: order.createdAt,
    reviewMessage: order.reviewMessage,
    items: (order.items || []).map((item) => ({
      productName: item.productName,
      colorName: item.colorName,
      sizeName: item.sizeName,
      requestedQuantity: Number(item.requestedQuantity || 0),
      reservedQuantity: Number(item.reservedQuantity || 0),
      pendingQuantity: Number(item.pendingQuantity || 0),
    })),
  };
}

function mapSummaryToDetailView(order: MarketplaceOrderSummary): OrderDetailView {
  return {
    code: order.code,
    status: order.status,
    publicStatus: order.publicStatus,
    createdAt: order.createdAt,
    reviewMessage: order.reviewMessage,
    clientName: order.clientName,
    clientPhone: order.clientPhone,
    totals: order.totals,
    items: (order.items || []).map((item) => ({
      productName: item.productName,
      colorName: item.colorName,
      sizeName: item.sizeName,
      requestedQuantity: Number(item.requestedQuantity || 0),
      reservedQuantity: Number(item.reservedQuantity || 0),
      pendingQuantity: Number(item.pendingQuantity || 0),
      unitPrice: Number(item.unitPrice || 0),
      subtotal: Number(item.subtotal || 0),
    })),
  };
}

export function MarketplaceTrackOrderPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useMarketplaceAuth();

  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingTrack, setLoadingTrack] = useState(false);
  const [manualError, setManualError] = useState('');
  const [myOrders, setMyOrders] = useState<MarketplaceMyOrderSummary[]>([]);
  const [detail, setDetail] = useState<OrderDetailView | null>(null);

  const detailSummary = useMemo(() => {
    if (!detail) {
      return {
        products: 0,
        requestedUnits: 0,
        reservedUnits: 0,
        pendingUnits: 0,
      };
    }

    const requestedUnits = detail.items.reduce((sum, item) => sum + Number(item.requestedQuantity || 0), 0);
    const reservedUnits = detail.items.reduce((sum, item) => sum + Number(item.reservedQuantity || 0), 0);
    const pendingUnits = detail.items.reduce((sum, item) => sum + Number(item.pendingQuantity || 0), 0);

    return {
      products: detail.items.length,
      requestedUnits,
      reservedUnits,
      pendingUnits,
    };
  }, [detail]);

  useEffect(() => {
    const codeFromQuery = String(searchParams.get('code') || '').trim().toUpperCase();
    if (codeFromQuery) {
      setCode(codeFromQuery);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!auth.hydrated) {
      return;
    }
    if (!auth.isAuthenticated) {
      return;
    }

    const codeFromQuery = String(searchParams.get('code') || '').trim().toUpperCase();
    if (codeFromQuery) {
      router.replace(`/marketplace/account?code=${encodeURIComponent(codeFromQuery)}`);
      return;
    }
    router.replace('/marketplace/account');
  }, [auth.hydrated, auth.isAuthenticated, router, searchParams]);

  const viewMyOrders = async () => {
    setManualError('');
    setDetail(null);
    setLoadingOrders(true);

    try {
      const token = auth.token;
      if (auth.isAuthenticated && token) {
        const orders = await listMyOrdersAuthenticated(token);
        setMyOrders(orders);
        return;
      }

      if (!phone.trim()) {
        setManualError('Ingresa el telefono de validacion.');
        setMyOrders([]);
        return;
      }

      const orders = await listMyOrders(phone.trim(), email.trim() || undefined, 20);
      setMyOrders(orders);
    } catch (error) {
      setMyOrders([]);
      if (error instanceof ApiRequestError) {
        setManualError(error.message || 'No se pudieron consultar tus pedidos.');
      } else {
        setManualError('No se pudieron consultar tus pedidos.');
      }
    } finally {
      setLoadingOrders(false);
    }
  };

  const searchByCode = async () => {
    setManualError('');
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode) {
      setManualError('Ingresa un codigo para buscar el pedido.');
      return;
    }

    setLoadingTrack(true);
    try {
      if (auth.isAuthenticated) {
        const fullDetail = await getOrderByCode(trimmedCode);
        setDetail(mapSummaryToDetailView(fullDetail));
        return;
      }

      if (!phone.trim()) {
        setManualError('Ingresa el telefono de validacion.');
        return;
      }

      const tracked = await trackOrder(trimmedCode, phone.trim());
      setDetail(mapTrackToDetailView(tracked));
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setManualError(error.message || 'No se encontro el pedido.');
      } else {
        setManualError('No se encontro el pedido.');
      }
    } finally {
      setLoadingTrack(false);
    }
  };

  const openOrder = async (orderCode: string) => {
    const normalizedCode = String(orderCode || '').trim().toUpperCase();
    if (!normalizedCode) {
      return;
    }

    setCode(normalizedCode);
    setManualError('');
    setLoadingTrack(true);
    try {
      const fullDetail = await getOrderByCode(normalizedCode);
      setDetail(mapSummaryToDetailView(fullDetail));
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setManualError(error.message || 'No se pudo cargar el detalle del pedido.');
      } else {
        setManualError('No se pudo cargar el detalle del pedido.');
      }
    } finally {
      setLoadingTrack(false);
    }
  };

  if (!auth.hydrated) {
    return <div className="catalog-state">Cargando seguimiento...</div>;
  }

  if (auth.isAuthenticated) {
    return <div className="catalog-state">Redirigiendo a tu panel de cuenta...</div>;
  }

  return (
    <section className="mk-track-page">
      <article className="track-card">
        <Link className="back-link" href="/marketplace">Volver al marketplace</Link>

        {!detail ? (
          <>
            <h1>Seguimiento de pedido</h1>
            <p>Como invitado, filtra por telefono y email para ver tus pedidos recientes.</p>

            <div className="track-form">
              <label className="field code-field">
                Codigo de pedido (opcional)
                <input type="text" value={code} onChange={(event) => setCode(event.target.value)} placeholder="MK-XXXXXXXX" />
              </label>
              <label className="field phone-field">
                Telefono
                <input type="text" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="999999999" />
              </label>
              <label className="field email-field">
                Email (opcional)
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="cliente@correo.com" />
              </label>
              <div className="actions">
                <button type="button" onClick={() => void viewMyOrders()} disabled={loadingOrders}>
                  {loadingOrders ? 'Buscando...' : 'Ver mis pedidos'}
                </button>
                <button type="button" className="code-search-btn" onClick={() => void searchByCode()} disabled={loadingTrack || !code.trim()}>
                  {loadingTrack ? 'Buscando...' : 'Buscar por codigo'}
                </button>
              </div>
            </div>

            {manualError ? <p className="error-msg">{manualError}</p> : null}

            {myOrders.length > 0 ? (
              <div className="orders-list-card">
                <h2>Ultimos pedidos</h2>
                <div className="orders-list">
                  {myOrders.map((order) => (
                    <button key={order.code} type="button" className="order-row" onClick={() => void openOrder(order.code)}>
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
              </div>
            ) : null}
          </>
        ) : (
          <>
            <div className="track-detail-head">
              <h1>Detalle de pedido</h1>
              <button type="button" className="back-to-list-btn" onClick={() => setDetail(null)}>
                Volver a pedidos
              </button>
            </div>

            {loadingTrack && !detail ? <p className="detail-loading">Cargando detalle del pedido...</p> : null}
            {manualError ? <p className="error-msg">{manualError}</p> : null}

            <div className="detail-summary-grid">
              <article><span>Codigo</span><strong>{detail.code}</strong></article>
              <article><span>Estado</span><strong>{detail.publicStatus}</strong></article>
              <article><span>Productos</span><strong>{detailSummary.products}</strong></article>
              <article><span>Solicitado</span><strong>{detailSummary.requestedUnits}</strong></article>
              <article><span>Reservado</span><strong>{detailSummary.reservedUnits}</strong></article>
              <article><span>Pendiente</span><strong>{detailSummary.pendingUnits}</strong></article>
            </div>

            <div className="result-card">
              <h2>{detail.code}</h2>
              <p className="order-status">{detail.publicStatus}</p>
              <p className="order-message">Fecha: {new Date(detail.createdAt).toLocaleString('es-PE')}</p>
              {detail.clientName || detail.clientPhone ? (
                <p className="order-message">Cliente: {detail.clientName || 'Sin nombre'} - {detail.clientPhone || 'Sin telefono'}</p>
              ) : null}
              {detail.totals ? <p className="order-message">Total pedido: {formatCurrencyPEN(detail.totals.total)}</p> : null}
              <p className="order-message">{detail.reviewMessage}</p>

              <div className="items-list">
                {detail.items.map((item) => (
                  <div key={`${item.productName}-${item.colorName}-${item.sizeName}`} className="item-row">
                    <div>
                      <strong>{item.productName}</strong>
                      <p>{item.colorName} / {item.sizeName}</p>
                    </div>
                    <div className="qty">
                      <span>Solicitado: {item.requestedQuantity}</span>
                      <span>Reservado: {item.reservedQuantity}</span>
                      <span className={item.pendingQuantity > 0 ? 'pending' : ''}>Pendiente: {item.pendingQuantity}</span>
                      {item.unitPrice !== undefined && item.subtotal !== undefined ? (
                        <>
                          <span>Precio: {formatCurrencyPEN(item.unitPrice)}</span>
                          <span>Subtotal: {formatCurrencyPEN(item.subtotal)}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </article>
    </section>
  );
}
