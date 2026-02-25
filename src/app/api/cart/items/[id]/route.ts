import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth-user";
import { canRoleBuy } from "@/lib/permissions";
import { withStore } from "@/lib/store";

const updateSchema = z.object({
  quantity: z.number().positive(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canRoleBuy(user.role)) {
    return NextResponse.json({ error: "Buying is not allowed for your role" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const result = await withStore((store) => {
    const cart = store.carts.find((entry) => entry.userId === user.id);
    if (!cart) {
      return { status: 404, body: { error: "Cart not found" } };
    }

    const cartItem = cart.items.find((entry) => entry.id === id);
    if (!cartItem) {
      return { status: 404, body: { error: "Cart item not found" } };
    }

    const product = store.products.find((entry) => entry.id === cartItem.productId);
    if (!product) {
      return { status: 404, body: { error: "Product not found" } };
    }

    if (parsed.data.quantity < product.minOrderQuantity) {
      return { status: 400, body: { error: "Below product minimum order quantity" } };
    }

    if (parsed.data.quantity > product.stockQuantity) {
      return { status: 400, body: { error: "Requested quantity exceeds stock" } };
    }

    cartItem.quantity = parsed.data.quantity;
    return { status: 200, body: { item: cartItem } };
  });

  return NextResponse.json(result.body, { status: result.status });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canRoleBuy(user.role)) {
    return NextResponse.json({ error: "Buying is not allowed for your role" }, { status: 403 });
  }

  const { id } = await context.params;

  const status = await withStore((store) => {
    const cart = store.carts.find((entry) => entry.userId === user.id);
    if (!cart) {
      return 404;
    }

    const before = cart.items.length;
    cart.items = cart.items.filter((entry) => entry.id !== id);
    return before === cart.items.length ? 404 : 204;
  });

  return new NextResponse(null, { status });
}
