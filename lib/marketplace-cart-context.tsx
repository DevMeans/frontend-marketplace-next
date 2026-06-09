'use client';

import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { MarketplaceCartItem, MarketplaceCatalogProduct, MarketplaceProductVariant } from './types';

const CART_STORAGE_KEY = 'marketplace_wholesale_cart_v2';
const PAYMENT_METHOD_STORAGE_KEY = 'marketplace_wholesale_checkout_payment_method_id_v1';

type MarketplaceCartContextValue = {
  hydrated: boolean;
  items: MarketplaceCartItem[];
  selectedPaymentMethodId: number | null;
  totalUnits: number;
  subtotal: number;
  pendingUnits: number;
  addVariants: (
    product: MarketplaceCatalogProduct,
    selections: Array<{ variant: MarketplaceProductVariant; quantity: number }>,
  ) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  removeVariant: (cartKey: string) => void;
  clear: () => void;
  setSelectedPaymentMethodId: (paymentMethodId: number | null) => void;
};

const MarketplaceCartContext = createContext<MarketplaceCartContextValue | null>(null);

function buildCartKey(variant: MarketplaceProductVariant): string {
  const variantId = Number(variant.id || 0);
  const sourceVariantId = Number(variant.sourceVariantId || variant.id || 0);
  if (variant.isVirtualMarketplaceVariant) {
    return `virtual-${sourceVariantId}-${variantId}`;
  }
  return `variant-${variantId}`;
}

function sanitizeCartItem(item: MarketplaceCartItem): MarketplaceCartItem | null {
  const variantId = Number(item.variantId);
  const quantity = Math.max(1, Math.floor(Number(item.quantity || 1)));
  if (!Number.isInteger(variantId) || variantId < 1) {
    return null;
  }

  return {
    ...item,
    cartKey: String(item.cartKey || `legacy-${variantId}-${item.colorName || ''}-${item.sizeName || ''}`),
    displayVariantId: Number(item.displayVariantId || item.variantId),
    sourceVariantId: Number(item.sourceVariantId || item.variantId),
    isVirtualMarketplaceVariant: item.isVirtualMarketplaceVariant === true,
    productImageUrl: item.productImageUrl || item.variantImageUrl || null,
    variantImageUrl: item.variantImageUrl || item.productImageUrl || null,
    variantId,
    quantity,
    unitPrice: Number(item.unitPrice || 0),
    availableStock: Number(item.availableStock || 0),
  };
}

function readInitialCartItems(): MarketplaceCartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as MarketplaceCartItem[];
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((item) => sanitizeCartItem(item))
      .filter((item): item is MarketplaceCartItem => Boolean(item));
  } catch {
    return [];
  }
}

function readInitialPaymentMethodId(): number | null {
  try {
    const raw = window.localStorage.getItem(PAYMENT_METHOD_STORAGE_KEY);
    if (!raw) return null;

    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function MarketplaceCartProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [items, setItems] = useState<MarketplaceCartItem[]>([]);
  const [selectedPaymentMethodId, setSelectedPaymentMethodIdState] = useState<number | null>(null);

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [items],
  );
  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0),
    [items],
  );
  const pendingUnits = useMemo(
    () =>
      items.reduce((sum, item) => {
        const pending = Math.max(0, Number(item.quantity || 0) - Number(item.availableStock || 0));
        return sum + pending;
      }, 0),
    [items],
  );

  useEffect(() => {
    const initialItems = readInitialCartItems();
    const initialPaymentMethodId = readInitialPaymentMethodId();
    setItems(initialItems);
    setSelectedPaymentMethodIdState(initialPaymentMethodId);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [hydrated, items]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    if (!selectedPaymentMethodId || selectedPaymentMethodId < 1) {
      window.localStorage.removeItem(PAYMENT_METHOD_STORAGE_KEY);
      return;
    }

    window.localStorage.setItem(PAYMENT_METHOD_STORAGE_KEY, String(selectedPaymentMethodId));
  }, [hydrated, selectedPaymentMethodId]);

  const addVariants = useCallback<MarketplaceCartContextValue['addVariants']>((product, selections) => {
    if (!Array.isArray(selections) || selections.length === 0) {
      return;
    }

    setItems((current) => {
      const next = [...current];

      for (const entry of selections) {
        const variant = entry?.variant;
        const quantity = Math.max(0, Math.floor(Number(entry?.quantity || 0)));
        if (!variant || quantity < 1) {
          continue;
        }

        const cartKey = buildCartKey(variant);
        const sourceVariantId = Number(variant.sourceVariantId || variant.id);
        const existingIndex = next.findIndex((item) => String(item.cartKey) === cartKey);
        if (existingIndex >= 0) {
          const merged = { ...next[existingIndex] };
          merged.quantity += quantity;
          merged.availableStock = Number(variant.availableStock || 0);
          merged.unitPrice = Number(variant.price || merged.unitPrice || 0);
          merged.productImageUrl = product.imageUrl || merged.productImageUrl || null;
          merged.variantImageUrl = variant.imageUrl || product.imageUrl || merged.variantImageUrl || null;
          next[existingIndex] = merged;
          continue;
        }

        next.push({
          cartKey,
          productId: Number(product.id),
          productName: String(product.name || 'Producto'),
          productImageUrl: product.imageUrl || variant.imageUrl || null,
          variantImageUrl: variant.imageUrl || product.imageUrl || null,
          displayVariantId: Number(variant.id),
          variantId: sourceVariantId,
          sourceVariantId,
          isVirtualMarketplaceVariant: variant.isVirtualMarketplaceVariant === true,
          sku: variant.sku || 'SIN-SKU',
          colorName: variant.color?.name || 'Unico',
          sizeName: variant.size?.name || 'Unica',
          unitPrice: Number(variant.price || 0),
          quantity,
          availableStock: Number(variant.availableStock || 0),
        });
      }

      return next;
    });
  }, []);

  const updateQuantity = useCallback<MarketplaceCartContextValue['updateQuantity']>((cartKey, quantity) => {
    const sanitized = Math.max(0, Math.floor(Number(quantity || 0)));
    setItems((current) => {
      if (sanitized === 0) {
        return current.filter((item) => String(item.cartKey) !== String(cartKey));
      }

      return current.map((item) =>
        String(item.cartKey) === String(cartKey)
          ? { ...item, quantity: sanitized }
          : item,
      );
    });
  }, []);

  const removeVariant = useCallback<MarketplaceCartContextValue['removeVariant']>((cartKey) => {
    setItems((current) => current.filter((item) => String(item.cartKey) !== String(cartKey)));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
  }, []);

  const setSelectedPaymentMethodId = useCallback((paymentMethodId: number | null) => {
    const normalized = Number(paymentMethodId);
    if (!Number.isInteger(normalized) || normalized < 1) {
      setSelectedPaymentMethodIdState(null);
      return;
    }
    setSelectedPaymentMethodIdState(normalized);
  }, []);

  const contextValue = useMemo<MarketplaceCartContextValue>(() => ({
    hydrated,
    items,
    selectedPaymentMethodId,
    totalUnits,
    subtotal,
    pendingUnits,
    addVariants,
    updateQuantity,
    removeVariant,
    clear,
    setSelectedPaymentMethodId,
  }), [
    hydrated,
    items,
    selectedPaymentMethodId,
    totalUnits,
    subtotal,
    pendingUnits,
    addVariants,
    updateQuantity,
    removeVariant,
    clear,
    setSelectedPaymentMethodId,
  ]);

  return (
    <MarketplaceCartContext.Provider value={contextValue}>
      {children}
    </MarketplaceCartContext.Provider>
  );
}

export function useMarketplaceCart() {
  const context = useContext(MarketplaceCartContext);
  if (!context) {
    throw new Error('useMarketplaceCart debe usarse dentro de MarketplaceCartProvider');
  }
  return context;
}
