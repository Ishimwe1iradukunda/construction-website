export const PRODUCT_REACTION_VALUES = ["LIKE", "LOVE", "INTERESTED"] as const;

export type ProductReactionValue = (typeof PRODUCT_REACTION_VALUES)[number];

export const GUEST_REACTION_COOKIE = "marketplace_guest_reactor";

export type ProductReactionSummary = {
  LIKE: number;
  LOVE: number;
  INTERESTED: number;
  total: number;
};

export function emptyReactionSummary(): ProductReactionSummary {
  return {
    LIKE: 0,
    LOVE: 0,
    INTERESTED: 0,
    total: 0,
  };
}

export function isProductReactionValue(value: unknown): value is ProductReactionValue {
  return typeof value === "string" && PRODUCT_REACTION_VALUES.includes(value as ProductReactionValue);
}

export function actorKeyForUser(userId: string) {
  return `user:${userId}`;
}

export function actorKeyForGuest(guestId: string) {
  return `guest:${guestId}`;
}
