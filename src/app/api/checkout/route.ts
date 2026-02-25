import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth-user";
import { canRoleBuy } from "@/lib/permissions";
import { createId, withStore } from "@/lib/store";

const fulfillmentMethods = ["DELIVERY", "PICKUP", "SITE_DROPOFF", "EXPRESS_DELIVERY"] as const;
const paymentMethods = ["CARD", "BANK_TRANSFER", "CASH_ON_DELIVERY", "CREDIT_LINE"] as const;

const checkoutSchema = z.object({
  fulfillmentMethod: z.enum(fulfillmentMethods),
  paymentMethod: z.enum(paymentMethods),
  addressId: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canRoleBuy(user.role)) {
    return NextResponse.json({ error: "Checkout is not allowed for your role" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const result = await withStore((store) => {
    const scopedUser = store.users.find((entry) => entry.id === user.id);
    if (!scopedUser) {
      return { status: 404, body: { error: "User not found" } };
    }

    const cart = store.carts.find((entry) => entry.userId === user.id);
    if (!cart || cart.items.length === 0) {
      return { status: 400, body: { error: "Cart is empty" } };
    }

    const addressId = parsed.data.fulfillmentMethod === "PICKUP" ? null : (parsed.data.addressId ?? null);
    if (!addressId && parsed.data.fulfillmentMethod !== "PICKUP") {
      return { status: 400, body: { error: "Delivery address is required for selected method" } };
    }

    if (addressId && !scopedUser.addresses.some((address) => address.id === addressId)) {
      return { status: 404, body: { error: "Address not found" } };
    }

    const enrichedItems = cart.items.map((item) => {
      const product = store.products.find((entry) => entry.id === item.productId);
      if (!product) {
        return null;
      }

      const seller = store.sellerProfiles.find((entry) => entry.id === product.sellerProfileId);

      return {
        cartItem: item,
        product,
        seller,
      };
    });

    if (enrichedItems.some((entry) => entry === null)) {
      return { status: 400, body: { error: "Cart contains unavailable products" } };
    }

    const validItems = enrichedItems.filter((entry) => entry !== null);

    for (const item of validItems) {
      if (!item.product.fulfillmentMethods.includes(parsed.data.fulfillmentMethod)) {
        return {
          status: 400,
          body: { error: `${item.product.title} does not support selected fulfillment option` },
        };
      }

      if (item.cartItem.quantity > item.product.stockQuantity) {
        return {
          status: 400,
          body: { error: `${item.product.title} no longer has enough stock` },
        };
      }
    }

    const subtotal = validItems.reduce(
      (sum, item) => sum + item.cartItem.quantity * item.product.unitPrice,
      0,
    );
    const deliveryFee = parsed.data.fulfillmentMethod === "PICKUP" ? 0 : Math.max(45, subtotal * 0.03);
    const total = subtotal + deliveryFee;

    const order = {
      id: createId("order"),
      userId: user.id,
      addressId,
      fulfillmentMethod: parsed.data.fulfillmentMethod,
      paymentMethod: parsed.data.paymentMethod,
      status: "CONFIRMED",
      subtotalAmount: subtotal,
      deliveryFee,
      totalAmount: total,
      createdAt: new Date().toISOString(),
      items: validItems.map((entry) => ({
        id: createId("order_item"),
        productId: entry.product.id,
        title: entry.product.title,
        unit: entry.product.unit,
        quantity: entry.cartItem.quantity,
        unitPrice: entry.product.unitPrice,
        lineTotal: entry.cartItem.quantity * entry.product.unitPrice,
        sellerLabel: entry.seller?.tradeName || "Unknown seller",
      })),
    };

    store.orders.unshift(order);

    for (const entry of validItems) {
      entry.product.stockQuantity -= entry.cartItem.quantity;
    }

    cart.items = [];

    return { status: 201, body: { order } };
  });

  return NextResponse.json(result.body, { status: result.status });
}
