import type { ProductReactionSummary, ProductReactionValue } from "@/lib/reactions";

export type BootstrapPayload = {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    companyName: string | null;
    addresses: Array<{
      id: string;
      label: string;
      line1: string;
      city: string;
      state: string;
      postalCode: string;
    }>;
  };
  categories: Array<{ id: string; name: string }>;
};

export type ProductDto = {
  id: string;
  title: string;
  slug: string;
  description: string;
  unit: string;
  unitPrice: number;
  stockQuantity: number;
  minOrderQuantity: number;
  imageUrl: string | null;
  fulfillmentMethods: string[];
  createdAt: string;
  category: { id: string; name: string };
  seller: {
    id: string;
    userId: string;
    tradeName: string;
    minimumDeliveryAmount: number;
    averageLeadTimeDays: number;
  };
  reactions: ProductReactionSummary;
  myReaction: ProductReactionValue | null;
};

export type CartDto = {
  id: string;
  items: Array<{
    id: string;
    quantity: number;
    productId: string;
    productTitle: string;
    unit: string;
    unitPrice: number;
    lineTotal: number;
    imageUrl: string | null;
    fulfillmentMethods: string[];
    sellerLabel: string;
  }>;
  subtotal: number;
};

export type OrderDto = {
  id: string;
  status: string;
  fulfillmentMethod: string;
  paymentMethod: string;
  subtotalAmount: number;
  deliveryFee: number;
  totalAmount: number;
  createdAt: string;
  items: Array<{
    id: string;
    title: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    sellerLabel: string;
  }>;
};
