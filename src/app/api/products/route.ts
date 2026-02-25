import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth-user";
import { canRoleSell } from "@/lib/permissions";
import { actorKeyForGuest, actorKeyForUser, emptyReactionSummary, GUEST_REACTION_COOKIE } from "@/lib/reactions";
import { createId, loadStore, nextProductSlug, withStore } from "@/lib/store";

const units = ["BAG", "TON", "M3", "PIECE", "ROLL"] as const;
const fulfillmentMethods = ["DELIVERY", "PICKUP", "SITE_DROPOFF", "EXPRESS_DELIVERY"] as const;
const sortValues = ["newest", "price_asc", "price_desc", "popular"] as const;

const createProductSchema = z.object({
  categoryId: z.string().min(1),
  title: z.string().min(4),
  description: z.string().min(12),
  unit: z.enum(units),
  unitPrice: z.number().positive(),
  stockQuantity: z.number().positive(),
  minOrderQuantity: z.number().positive(),
  imageUrl: z.string().url().optional().or(z.literal("")),
  fulfillmentMethods: z.array(z.enum(fulfillmentMethods)).min(1),
  supportsNegotiation: z.boolean().optional(),
});

function shapeProducts(store: Awaited<ReturnType<typeof loadStore>>, actorKey: string | null) {
  return store.products.map((product) => {
    const category = store.categories.find((entry) => entry.id === product.categoryId)!;
    const seller = store.sellerProfiles.find((entry) => entry.id === product.sellerProfileId)!;
    const reactions = emptyReactionSummary();
    let myReaction: "LIKE" | "LOVE" | "INTERESTED" | null = null;

    for (const reaction of store.productReactions) {
      if (reaction.productId !== product.id) {
        continue;
      }

      reactions[reaction.value] += 1;
      reactions.total += 1;

      if (actorKey && reaction.actorKey === actorKey) {
        myReaction = reaction.value;
      }
    }

    return {
      id: product.id,
      title: product.title,
      slug: product.slug,
      description: product.description,
      unit: product.unit,
      unitPrice: product.unitPrice,
      stockQuantity: product.stockQuantity,
      minOrderQuantity: product.minOrderQuantity,
      imageUrl: product.imageUrl,
      supportsNegotiation: product.supportsNegotiation,
      fulfillmentMethods: product.fulfillmentMethods,
      createdAt: product.createdAt,
      category: {
        id: category.id,
        name: category.name,
      },
      seller: {
        id: seller.id,
        userId: seller.userId,
        tradeName: seller.tradeName,
        minimumDeliveryAmount: seller.minimumDeliveryAmount,
        averageLeadTimeDays: seller.averageLeadTimeDays,
      },
      reactions,
      myReaction,
    };
  });
}

export async function GET(request: NextRequest) {
  const categoryId = request.nextUrl.searchParams.get("categoryId");
  const search = request.nextUrl.searchParams.get("q")?.toLowerCase() ?? "";
  const requestedSort = request.nextUrl.searchParams.get("sort");
  const sortBy = sortValues.includes((requestedSort || "") as (typeof sortValues)[number])
    ? (requestedSort as (typeof sortValues)[number])
    : "newest";
  const [store, user] = await Promise.all([loadStore(), getAuthenticatedUser(request)]);
  const guestId = request.cookies.get(GUEST_REACTION_COOKIE)?.value?.trim() || null;
  const actorKey = user ? actorKeyForUser(user.id) : guestId ? actorKeyForGuest(guestId) : null;
  const products = shapeProducts(store, actorKey)
    .filter((product) => {
    const categoryPass = !categoryId || product.category.id === categoryId;
    const searchPass = !search || product.title.toLowerCase().includes(search);
    return categoryPass && searchPass;
  });

  products.sort((a, b) => {
    if (sortBy === "price_asc") {
      return a.unitPrice - b.unitPrice;
    }

    if (sortBy === "price_desc") {
      return b.unitPrice - a.unitPrice;
    }

    if (sortBy === "popular") {
      if (b.reactions.total !== a.reactions.total) {
        return b.reactions.total - a.reactions.total;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return NextResponse.json(
    {
      products,
      categories: store.categories.map((category) => ({
        id: category.id,
        name: category.name,
      })),
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canRoleSell(user.role)) {
    return NextResponse.json({ error: "Selling is not allowed for your role" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createProductSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const created = await withStore((store) => {
    const scopedUser = store.users.find((entry) => entry.id === user.id);
    if (!scopedUser || scopedUser.role !== "SELLER" || !scopedUser.sellerProfileId) {
      return null;
    }

    const seller = store.sellerProfiles.find((entry) => entry.id === scopedUser.sellerProfileId);
    if (!seller) {
      return null;
    }

    const data = parsed.data;
    const product = {
      id: createId("prod"),
      sellerProfileId: seller.id,
      sellerUserId: scopedUser.id,
      categoryId: data.categoryId,
      title: data.title,
      slug: nextProductSlug(store, data.title),
      description: data.description,
      unit: data.unit,
      unitPrice: data.unitPrice,
      stockQuantity: data.stockQuantity,
      minOrderQuantity: data.minOrderQuantity,
      imageUrl: data.imageUrl || null,
      supportsNegotiation: data.supportsNegotiation ?? false,
      fulfillmentMethods: data.fulfillmentMethods,
      createdAt: new Date().toISOString(),
    };

    store.products.unshift(product);

    return {
      ...product,
      category: {
        id: data.categoryId,
        name: store.categories.find((entry) => entry.id === data.categoryId)?.name || "",
      },
      seller: {
        id: seller.id,
        userId: seller.userId,
        tradeName: seller.tradeName,
        minimumDeliveryAmount: seller.minimumDeliveryAmount,
        averageLeadTimeDays: seller.averageLeadTimeDays,
      },
      reactions: emptyReactionSummary(),
      myReaction: null,
      createdAt: product.createdAt,
    };
  });

  if (!created) {
    return NextResponse.json({ error: "No seller profile is attached to this account" }, { status: 403 });
  }

  return NextResponse.json({ product: created }, { status: 201 });
}
