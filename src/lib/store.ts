import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { isProductReactionValue, ProductReactionValue } from "@/lib/reactions";

export type StoredUser = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "BUYER" | "SELLER" | "ADMIN";
  companyName: string | null;
  phone: string | null;
  sellerProfileId?: string;
  addresses: Array<{
    id: string;
    label: string;
    contactName: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
  }>;
};

export type StoredCategory = { id: string; name: string; slug: string };

export type StoredProduct = {
  id: string;
  sellerProfileId: string;
  sellerUserId: string;
  categoryId: string;
  title: string;
  slug: string;
  description: string;
  unit: string;
  unitPrice: number;
  stockQuantity: number;
  minOrderQuantity: number;
  imageUrl: string | null;
  supportsNegotiation: boolean;
  fulfillmentMethods: string[];
  createdAt: string;
};

export type StoredProductReaction = {
  id: string;
  productId: string;
  actorKey: string;
  value: ProductReactionValue;
  createdAt: string;
  updatedAt: string;
};

export type StoredCartItem = { id: string; productId: string; quantity: number };
export type StoredCart = { id: string; userId: string; items: StoredCartItem[] };

export type StoredOrder = {
  id: string;
  userId: string;
  addressId: string | null;
  fulfillmentMethod: string;
  paymentMethod: string;
  status: string;
  subtotalAmount: number;
  deliveryFee: number;
  totalAmount: number;
  createdAt: string;
  items: Array<{
    id: string;
    productId: string;
    title: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    sellerLabel: string;
  }>;
};

export type Store = {
  users: StoredUser[];
  categories: StoredCategory[];
  sellerProfiles: Array<{
    id: string;
    userId: string;
    tradeName: string;
    minimumDeliveryAmount: number;
    serviceRadiusKm: number;
    averageLeadTimeDays: number;
  }>;
  products: StoredProduct[];
  productReactions: StoredProductReaction[];
  carts: StoredCart[];
  orders: StoredOrder[];
};

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "marketplace.json");
let cache: Store | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function id(prefix: string) {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
}

function seedStore(): Store {
  const demoPasswordHash = "$2b$10$j1eNCySoqnlAo6q61P3SKeqV2QJ7Air27JgHr7a0kL1ihWD/jZxgC";
  const categories: StoredCategory[] = [
    { id: id("cat"), name: "Cement & Concrete", slug: "cement-concrete" },
    { id: id("cat"), name: "Steel & Reinforcement", slug: "steel-reinforcement" },
    { id: id("cat"), name: "Aggregates", slug: "aggregates" },
    { id: id("cat"), name: "Electrical", slug: "electrical" },
    { id: id("cat"), name: "Plumbing", slug: "plumbing" },
    { id: id("cat"), name: "Finishes", slug: "finishes" },
  ];

  const sellerProfileId = id("seller_profile");
  const sellerUserId = id("user");
  const buyerUserId = id("user");

  const users: StoredUser[] = [
    {
      id: sellerUserId,
      name: "BuildMax Supplies",
      email: "seller@buildmax.com",
      passwordHash: demoPasswordHash,
      role: "SELLER",
      companyName: "BuildMax Supplies LLC",
      phone: "+1-555-0101",
      sellerProfileId,
      addresses: [
        {
          id: id("addr"),
          label: "Main Yard",
          contactName: "Dispatch Desk",
          line1: "480 Industrial Park Rd",
          line2: null,
          city: "Houston",
          state: "TX",
          postalCode: "77001",
        },
      ],
    },
    {
      id: buyerUserId,
      name: "Atlas Contractors",
      email: "buyer@atlascontractors.com",
      passwordHash: demoPasswordHash,
      role: "BUYER",
      companyName: "Atlas Contractors Inc.",
      phone: "+1-555-0199",
      addresses: [
        {
          id: id("addr"),
          label: "HQ Site",
          contactName: "Site Manager",
          line1: "209 Riverstone Ave",
          line2: null,
          city: "Austin",
          state: "TX",
          postalCode: "73301",
        },
        {
          id: id("addr"),
          label: "Warehouse",
          contactName: "Procurement Team",
          line1: "88 Logistics Blvd",
          line2: null,
          city: "Round Rock",
          state: "TX",
          postalCode: "78664",
        },
      ],
    },
  ];

  const sellerProfiles = [
    {
      id: sellerProfileId,
      userId: sellerUserId,
      tradeName: "BuildMax Materials",
      minimumDeliveryAmount: 500,
      serviceRadiusKm: 120,
      averageLeadTimeDays: 2,
    },
  ];

  const categoryBySlug = new Map(categories.map((entry) => [entry.slug, entry.id]));

  const products: StoredProduct[] = [
    {
      id: id("prod"),
      sellerProfileId,
      sellerUserId,
      categoryId: categoryBySlug.get("cement-concrete")!,
      title: "Portland Cement Type I 50kg",
      slug: "portland-cement-type-i-50kg",
      description: "High-strength general-purpose cement, ideal for structural and masonry works.",
      unit: "BAG",
      unitPrice: 9.8,
      stockQuantity: 4500,
      minOrderQuantity: 20,
      imageUrl: "https://images.unsplash.com/photo-1590247813693-5541d1c609fd?w=1200&q=80",
      supportsNegotiation: false,
      fulfillmentMethods: ["DELIVERY", "PICKUP", "EXPRESS_DELIVERY"],
      createdAt: new Date().toISOString(),
    },
    {
      id: id("prod"),
      sellerProfileId,
      sellerUserId,
      categoryId: categoryBySlug.get("steel-reinforcement")!,
      title: "Rebar Grade 60 - 12mm",
      slug: "rebar-grade-60-12mm",
      description: "Corrosion-resistant steel rebar, sold by ton with traceable mill certifications.",
      unit: "TON",
      unitPrice: 720,
      stockQuantity: 140,
      minOrderQuantity: 1,
      imageUrl: "https://images.unsplash.com/photo-1590502593747-42a996133562?w=1200&q=80",
      supportsNegotiation: false,
      fulfillmentMethods: ["DELIVERY", "SITE_DROPOFF"],
      createdAt: new Date().toISOString(),
    },
    {
      id: id("prod"),
      sellerProfileId,
      sellerUserId,
      categoryId: categoryBySlug.get("aggregates")!,
      title: "Washed River Sand",
      slug: "washed-river-sand",
      description: "Clean, washed river sand suitable for concrete mixes and plastering.",
      unit: "M3",
      unitPrice: 44,
      stockQuantity: 520,
      minOrderQuantity: 5,
      imageUrl: "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=1200&q=80",
      supportsNegotiation: false,
      fulfillmentMethods: ["DELIVERY", "SITE_DROPOFF"],
      createdAt: new Date().toISOString(),
    },
    {
      id: id("prod"),
      sellerProfileId,
      sellerUserId,
      categoryId: categoryBySlug.get("electrical")!,
      title: "Copper Cable 2.5mm (100m Roll)",
      slug: "copper-cable-2-5mm-roll",
      description: "Flame-retardant copper cable for residential and commercial electrical works.",
      unit: "ROLL",
      unitPrice: 86,
      stockQuantity: 320,
      minOrderQuantity: 2,
      imageUrl: "https://images.unsplash.com/photo-1611270634834-6e4f4f3b9d9f?w=1200&q=80",
      supportsNegotiation: false,
      fulfillmentMethods: ["DELIVERY", "PICKUP"],
      createdAt: new Date().toISOString(),
    },
  ];

  return {
    users,
    categories,
    sellerProfiles,
    products,
    productReactions: [],
    carts: [
      {
        id: id("cart"),
        userId: buyerUserId,
        items: [],
      },
    ],
    orders: [],
  };
}

export async function loadStore() {
  if (cache) {
    return structuredClone(cache);
  }

  await mkdir(DATA_DIR, { recursive: true });

  try {
    const file = await readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(file) as Store & {
      productReactions?: StoredProductReaction[];
    };
    for (const user of parsed.users) {
      if (!("passwordHash" in user) || !user.passwordHash) {
        user.passwordHash = "$2b$10$j1eNCySoqnlAo6q61P3SKeqV2QJ7Air27JgHr7a0kL1ihWD/jZxgC";
      }
    }
    if (!Array.isArray(parsed.productReactions)) {
      parsed.productReactions = [];
    } else {
      parsed.productReactions = parsed.productReactions.filter((entry) => {
        if (!entry || typeof entry !== "object") {
          return false;
        }

        if (typeof entry.id !== "string" || typeof entry.productId !== "string") {
          return false;
        }

        if (typeof entry.actorKey !== "string") {
          return false;
        }

        if (!isProductReactionValue(entry.value)) {
          return false;
        }

        return typeof entry.createdAt === "string" && typeof entry.updatedAt === "string";
      });
    }
    cache = parsed;
    return structuredClone(parsed);
  } catch {
    const seeded = seedStore();
    await saveStore(seeded);
    return structuredClone(seeded);
  }
}

export async function saveStore(store: Store) {
  cache = structuredClone(store);
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(store, null, 2), "utf8");
}

export async function withStore<T>(fn: (store: Store) => T | Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    writeQueue = writeQueue
      .then(async () => {
        const store = await loadStore();
        const result = await fn(store);
        await saveStore(store);
        resolve(result);
      })
      .catch((error) => {
        reject(error);
      });
  });
}

export function nextProductSlug(store: Store, title: string) {
  const base = slugify(title);
  let candidate = base;
  let index = 2;

  while (store.products.some((entry) => entry.slug === candidate)) {
    candidate = `${base}-${index}`;
    index += 1;
  }

  return candidate;
}

export function createId(prefix: string) {
  return id(prefix);
}
