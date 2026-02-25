import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-user";
import { loadStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = await loadStore();
  const currentUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    companyName: user.companyName,
    addresses: user.addresses.map((address) => ({
      id: address.id,
      label: address.label,
      line1: address.line1,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
    })),
  };

  const categories = store.categories.map((category) => ({ id: category.id, name: category.name }));

  return NextResponse.json(
    { user: currentUser, categories },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}
