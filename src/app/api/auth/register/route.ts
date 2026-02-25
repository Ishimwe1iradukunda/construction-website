import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken, setSessionCookie } from "@/lib/auth-session";
import { createId, withStore } from "@/lib/store";

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["BUYER", "SELLER"]),
  companyName: z.string().min(2).optional(),
  phone: z.string().min(7).optional(),
  line1: z.string().min(4),
  city: z.string().min(2),
  state: z.string().min(2),
  postalCode: z.string().min(4),
});

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const passwordHash = await bcrypt.hash(data.password, 10);

  const result = await withStore((store) => {
    const existing = store.users.find((entry) => entry.email.toLowerCase() === data.email.toLowerCase());
    if (existing) {
      return { error: "An account with this email already exists", status: 409 };
    }

    const userId = createId("user");
    const addressId = createId("addr");

    const user = {
      id: userId,
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role,
      companyName: data.companyName || null,
      phone: data.phone || null,
      addresses: [
        {
          id: addressId,
          label: data.role === "SELLER" ? "Business Location" : "Primary Site",
          contactName: data.name,
          line1: data.line1,
          line2: null,
          city: data.city,
          state: data.state,
          postalCode: data.postalCode,
        },
      ],
      ...(data.role === "SELLER" ? { sellerProfileId: createId("seller_profile") } : {}),
    };

    store.users.push(user);

    if (data.role === "SELLER") {
      store.sellerProfiles.push({
        id: user.sellerProfileId!,
        userId,
        tradeName: data.companyName || `${data.name} Supplies`,
        minimumDeliveryAmount: 0,
        serviceRadiusKm: 50,
        averageLeadTimeDays: 2,
      });
    }

    store.carts.push({
      id: createId("cart"),
      userId,
      items: [],
    });

    return {
      status: 201,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        companyName: user.companyName,
      },
    };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const token = await createSessionToken({
    sub: result.user.id,
    role: result.user.role,
    email: result.user.email,
    name: result.user.name,
  });

  const response = NextResponse.json({ user: result.user }, { status: 201 });
  setSessionCookie(response, token);
  return response;
}
