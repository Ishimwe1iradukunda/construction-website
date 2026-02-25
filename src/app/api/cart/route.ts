import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth-user";
import { canRoleBuy } from "@/lib/permissions";
import { createId, loadStore, saveStore, withStore } from "@/lib/store";

const addCartItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().positive(),
});

function shapeCart(store: Awaited<ReturnType<typeof loadStore>>, userId: string) {
  let cart = store.carts.find((entry) => entry.userId === userId);
  if (!cart) {
    cart = { id: createId("cart"), userId, items: [] };
    store.carts.push(cart);
  }

  const items = cart.items
    .map((entry) => {
      const product = store.products.find((item) => item.id === entry.productId);
      if (!product) {
        return null;
      }

      const seller = store.sellerProfiles.find((item) => item.id === product.sellerProfileId);

      return {
        id: entry.id,
        quantity: entry.quantity,
        productId: product.id,
        productTitle: product.title,
        unit: product.unit,
        unitPrice: product.unitPrice,
        lineTotal: entry.quantity * product.unitPrice,
        imageUrl: product.imageUrl,
        fulfillmentMethods: product.fulfillmentMethods,
        sellerLabel: seller?.tradeName || "Unknown seller",
      };
    })
    .filter(
      (item): item is {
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
      } => item !== null,
    );

  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  return { id: cart.id, items, subtotal };
}

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canRoleBuy(user.role)) {
    return NextResponse.json({ error: "Buying is not allowed for your role" }, { status: 403 });
  }

  const store = await loadStore();
  const hadCart = store.carts.some((entry) => entry.userId === user.id);
  const cart = shapeCart(store, user.id);
  if (!hadCart) {
    await saveStore(store);
  }
  return NextResponse.json(cart);
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canRoleBuy(user.role)) {
    return NextResponse.json({ error: "Buying is not allowed for your role" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = addCartItemSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const result = await withStore((store) => {
    let cart = store.carts.find((entry) => entry.userId === user.id);
    if (!cart) {
      cart = { id: createId("cart"), userId: user.id, items: [] };
      store.carts.push(cart);
    }

    const product = store.products.find((entry) => entry.id === parsed.data.productId);
    if (!product) {
      return { status: 404, body: { error: "Product not found" } };
    }

    if (parsed.data.quantity < product.minOrderQuantity) {
      return {
        status: 400,
        body: { error: `Minimum order for this product is ${product.minOrderQuantity}` },
      };
    }

    const existing = cart.items.find((item) => item.productId === product.id);
    const quantity = (existing?.quantity || 0) + parsed.data.quantity;

    if (quantity > product.stockQuantity) {
      return { status: 400, body: { error: "Requested quantity exceeds current stock" } };
    }

    if (existing) {
      existing.quantity = quantity;
      return { status: 200, body: { item: existing } };
    }

    const item = {
      id: createId("cart_item"),
      productId: product.id,
      quantity: parsed.data.quantity,
    };

    cart.items.push(item);
    return { status: 201, body: { item } };
  });

  return NextResponse.json(result.body, { status: result.status });
}
