import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth-user";
import {
  actorKeyForGuest,
  actorKeyForUser,
  emptyReactionSummary,
  GUEST_REACTION_COOKIE,
  PRODUCT_REACTION_VALUES,
} from "@/lib/reactions";
import { createId, withStore } from "@/lib/store";

const setReactionSchema = z.object({
  reaction: z.enum(PRODUCT_REACTION_VALUES).nullable(),
});

function summarizeProductReactions(
  productId: string,
  actorKey: string,
  reactions: Array<{
    productId: string;
    actorKey: string;
    value: "LIKE" | "LOVE" | "INTERESTED";
  }>,
) {
  const summary = emptyReactionSummary();
  let myReaction: "LIKE" | "LOVE" | "INTERESTED" | null = null;

  for (const reaction of reactions) {
    if (reaction.productId !== productId) {
      continue;
    }

    summary[reaction.value] += 1;
    summary.total += 1;

    if (reaction.actorKey === actorKey) {
      myReaction = reaction.value;
    }
  }

  return { reactions: summary, myReaction };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id: productId } = await context.params;
  const body = await request.json();
  const parsed = setReactionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const user = await getAuthenticatedUser(request);
  const currentGuestId = request.cookies.get(GUEST_REACTION_COOKIE)?.value?.trim();
  const guestId = user ? null : currentGuestId || createId("guest");
  const actorKey = user ? actorKeyForUser(user.id) : actorKeyForGuest(guestId!);
  const shouldSetGuestCookie = !user && !currentGuestId;

  const result = await withStore((store) => {
    const hasProduct = store.products.some((entry) => entry.id === productId);
    if (!hasProduct) {
      return { status: 404, body: { error: "Product not found" } };
    }

    const existing = store.productReactions.find(
      (entry) => entry.productId === productId && entry.actorKey === actorKey,
    );

    if (!parsed.data.reaction) {
      if (existing) {
        store.productReactions = store.productReactions.filter(
          (entry) => !(entry.productId === productId && entry.actorKey === actorKey),
        );
      }
    } else if (existing) {
      existing.value = parsed.data.reaction;
      existing.updatedAt = new Date().toISOString();
    } else {
      const now = new Date().toISOString();
      store.productReactions.push({
        id: createId("reaction"),
        productId,
        actorKey,
        value: parsed.data.reaction,
        createdAt: now,
        updatedAt: now,
      });
    }

    return {
      status: 200,
      body: summarizeProductReactions(productId, actorKey, store.productReactions),
    };
  });

  const response = NextResponse.json(result.body, { status: result.status });

  if (shouldSetGuestCookie && guestId) {
    response.cookies.set({
      name: GUEST_REACTION_COOKIE,
      value: guestId,
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}
