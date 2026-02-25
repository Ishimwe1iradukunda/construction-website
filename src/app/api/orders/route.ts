import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-user";
import { canRoleViewOrders } from "@/lib/permissions";
import { loadStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canRoleViewOrders(user.role)) {
    return NextResponse.json({ error: "Orders are not available for your role" }, { status: 403 });
  }

  const store = await loadStore();
  const orders = store.orders.filter((order) => order.userId === user.id);

  return NextResponse.json({ orders });
}
