export interface MarketplaceProductVariant {
  id: number;
  sourceVariantId?: number;
  isVirtualMarketplaceVariant?: boolean;
  sku: string;
  barcode?: string | null;
  price: number;
  imageUrl?: string | null;
  color?: {
    id: number;
    name: string;
    hex?: string | null;
  } | null;
  size?: {
    id: number;
    name: string;
  } | null;
  availableStock: number;
  reservedStock: number;
  isSimpleVariant?: boolean;
  isSizeOnlyVariant?: boolean;
}

export interface MarketplaceCatalogProduct {
  id: number;
  slug?: string | null;
  name: string;
  description?: string | null;
  category?: {
    id: number;
    name: string;
  } | null;
  imageUrl?: string | null;
  images: Array<{ id: number; url: string }>;
  variants: MarketplaceProductVariant[];
  colors: Array<{ id: number; name: string; hex?: string | null }>;
  sizes: Array<{ id: number; name: string }>;
  minPrice: number;
  maxPrice: number;
  totalAvailableStock: number;
  hasStock: boolean;
  allowBackorder: boolean;
  availabilityLabel: string;
}

export interface MarketplaceCatalogResponse {
  data: MarketplaceCatalogProduct[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PublicProductFilters {
  skip?: number;
  take?: number;
  search?: string;
  categoryId?: number;
  colorId?: number;
  sizeId?: number;
  inStock?: boolean;
  allowBackorder?: boolean;
}

export interface MarketplaceCartItem {
  cartKey: string;
  productId: number;
  productName: string;
  productImageUrl?: string | null;
  variantImageUrl?: string | null;
  displayVariantId: number;
  variantId: number;
  sourceVariantId?: number;
  isVirtualMarketplaceVariant?: boolean;
  sku: string;
  colorName: string;
  sizeName: string;
  unitPrice: number;
  quantity: number;
  availableStock: number;
}

export interface MarketplaceOrderItemSummary {
  variantId: number;
  productName: string;
  colorName: string;
  sizeName: string;
  requestedQuantity: number;
  reservedQuantity: number;
  pendingQuantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface MarketplaceOrderSummary {
  code: string;
  status: string;
  publicStatus: string;
  createdAt: string;
  clientName: string;
  clientPhone: string;
  totals: {
    subtotal: number;
    tax: number;
    total: number;
  };
  items: MarketplaceOrderItemSummary[];
  reviewMessage: string;
}

export interface MarketplaceTrackResponse {
  code: string;
  status: string;
  publicStatus: string;
  createdAt: string;
  hasPending: boolean;
  reviewMessage: string;
  items: Array<{
    productName: string;
    colorName: string;
    sizeName: string;
    requestedQuantity: number;
    reservedQuantity: number;
    pendingQuantity: number;
  }>;
}

export interface MarketplaceMyOrderSummary {
  code: string;
  status: string;
  publicStatus: string;
  createdAt: string;
  totals: {
    subtotal: number;
    tax: number;
    total: number;
  };
  requestedUnits: number;
  reservedUnits: number;
  pendingUnits: number;
  hasPending: boolean;
  reviewMessage: string;
}

export interface MarketplaceCheckoutPaymentMethod {
  id: number;
  name: string;
  code: string;
}

export interface MarketplaceCheckoutPaymentConfig {
  enabled: boolean;
  includeIgv: boolean;
  igvRate: number;
  methods: MarketplaceCheckoutPaymentMethod[];
}

export interface MarketplacePublicStore {
  id: number;
  name: string;
  code: string;
  type: 'STORE' | 'WAREHOUSE';
}

export interface MarketplaceCheckoutPayload {
  sourceStoreId: number;
  deliveryType: 'PICKUP' | 'DELIVERY';
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  companyName?: string;
  ruc?: string;
  pickupStoreId?: number;
  deliveryAddress?: string;
  deliveryReference?: string;
  paymentMethodId?: number;
  note?: string;
  items: Array<{
    variantId: number;
    quantity: number;
    unitPrice?: number;
    colorName?: string;
    sizeName?: string;
    displayVariantId?: number;
  }>;
}

export interface MarketplaceAuthUser {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: string | null;
}

export interface MarketplaceAuthResponse {
  token: string;
  user: MarketplaceAuthUser;
}
