import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getOrderByCode } from '@/lib/marketplace-api';
import { formatCurrencyPEN } from '@/lib/format';

interface OrderConfirmationPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: OrderConfirmationPageProps): Promise<Metadata> {
  const { code } = await params;
  return {
    title: `Pedido ${String(code || '').toUpperCase()} | Marketplace mayorista`,
    description: 'Resumen y confirmacion de tu pedido mayorista.',
    robots: {
      index: false,
      follow: false,
    },
    alternates: {
      canonical: `/marketplace/order-confirmation/${encodeURIComponent(code)}`,
    },
  };
}

export default async function OrderConfirmationPage({ params }: OrderConfirmationPageProps) {
  const { code } = await params;
  const normalizedCode = String(code || '').trim().toUpperCase();
  if (!normalizedCode) {
    notFound();
  }

  const order = await getOrderByCode(normalizedCode).catch(() => null);
  if (!order) {
    notFound();
  }

  return (
    <section className="mk-confirm-page">
      <header className="confirm-head">
        <div>
          <Link className="back-link" href="/marketplace">Volver al marketplace</Link>
          <h1>Pedido registrado</h1>
          <p>Codigo: <strong>{order.code}</strong></p>
          <p>{order.reviewMessage}</p>
        </div>
      </header>

      <div className="confirm-summary-grid">
        <article><span>Estado</span><strong>{order.publicStatus}</strong></article>
        <article><span>Fecha</span><strong>{new Date(order.createdAt).toLocaleString('es-PE')}</strong></article>
        <article><span>Cliente</span><strong>{order.clientName}</strong></article>
        <article><span>Telefono</span><strong>{order.clientPhone}</strong></article>
      </div>

      <section className="confirm-items-card">
        <h2>Detalle de productos</h2>
        <div className="detail-items">
          {order.items.map((item) => (
            <article key={`${item.productName}-${item.colorName}-${item.sizeName}`} className="detail-item">
              <strong>{item.productName}</strong>
              <p>{item.colorName} / {item.sizeName}</p>
              <p>Solicitado: {item.requestedQuantity} - Reservado: {item.reservedQuantity} - Pendiente: {item.pendingQuantity}</p>
              <p>Precio: {formatCurrencyPEN(item.unitPrice)} - Subtotal: {formatCurrencyPEN(item.subtotal)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="confirm-total-card">
        <h2>Totales</h2>
        <div className="summary-total">
          <div><span>Subtotal</span><strong>{formatCurrencyPEN(order.totals.subtotal)}</strong></div>
          <div><span>IGV</span><strong>{formatCurrencyPEN(order.totals.tax)}</strong></div>
          <div className="total"><span>Total</span><strong>{formatCurrencyPEN(order.totals.total)}</strong></div>
        </div>
      </section>
    </section>
  );
}
