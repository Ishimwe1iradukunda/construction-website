import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.productFulfillment.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.address.deleteMany();
  await prisma.sellerProfile.deleteMany();
  await prisma.user.deleteMany();

  const categories = await prisma.category.createManyAndReturn({
    data: [
      { name: "Cement & Concrete", slug: "cement-concrete" },
      { name: "Steel & Reinforcement", slug: "steel-reinforcement" },
      { name: "Aggregates", slug: "aggregates" },
      { name: "Electrical", slug: "electrical" },
      { name: "Plumbing", slug: "plumbing" },
      { name: "Finishes", slug: "finishes" },
    ],
  });

  const sellerUser = await prisma.user.create({
    data: {
      name: "BuildMax Supplies",
      email: "seller@buildmax.com",
      role: "SELLER",
      phone: "+1-555-0101",
      companyName: "BuildMax Supplies LLC",
      addresses: {
        create: {
          label: "Main Yard",
          contactName: "Dispatch Desk",
          line1: "480 Industrial Park Rd",
          city: "Houston",
          state: "TX",
          postalCode: "77001",
        },
      },
    },
  });

  const buyerUser = await prisma.user.create({
    data: {
      name: "Atlas Contractors",
      email: "buyer@atlascontractors.com",
      role: "BUYER",
      phone: "+1-555-0199",
      companyName: "Atlas Contractors Inc.",
      addresses: {
        create: [
          {
            label: "HQ Site",
            contactName: "Site Manager",
            line1: "209 Riverstone Ave",
            city: "Austin",
            state: "TX",
            postalCode: "73301",
          },
          {
            label: "Warehouse",
            contactName: "Procurement Team",
            line1: "88 Logistics Blvd",
            city: "Round Rock",
            state: "TX",
            postalCode: "78664",
          },
        ],
      },
    },
  });

  await prisma.cart.create({
    data: {
      userId: buyerUser.id,
    },
  });

  const sellerProfile = await prisma.sellerProfile.create({
    data: {
      userId: sellerUser.id,
      tradeName: "BuildMax Materials",
      minimumDeliveryAmount: 500,
      serviceRadiusKm: 120,
      averageLeadTimeDays: 2,
    },
  });

  const bySlug = new Map(categories.map((category) => [category.slug, category.id]));

  const catalog = [
    {
      categorySlug: "cement-concrete",
      title: "Portland Cement Type I 50kg",
      slug: "portland-cement-type-i-50kg",
      description: "High-strength general-purpose cement, ideal for structural and masonry works.",
      unit: "BAG",
      unitPrice: 9.8,
      stockQuantity: 4500,
      minOrderQuantity: 20,
      imageUrl: "https://images.unsplash.com/photo-1590247813693-5541d1c609fd?w=1200&q=80",
      methods: ["DELIVERY", "PICKUP", "EXPRESS_DELIVERY"],
    },
    {
      categorySlug: "steel-reinforcement",
      title: "Rebar Grade 60 - 12mm",
      slug: "rebar-grade-60-12mm",
      description: "Corrosion-resistant steel rebar, sold by ton with traceable mill certifications.",
      unit: "TON",
      unitPrice: 720,
      stockQuantity: 140,
      minOrderQuantity: 1,
      imageUrl: "https://images.unsplash.com/photo-1590502593747-42a996133562?w=1200&q=80",
      methods: ["DELIVERY", "SITE_DROPOFF"],
    },
    {
      categorySlug: "aggregates",
      title: "Washed River Sand",
      slug: "washed-river-sand",
      description: "Clean, washed river sand suitable for concrete mixes and plastering.",
      unit: "M3",
      unitPrice: 44,
      stockQuantity: 520,
      minOrderQuantity: 5,
      imageUrl: "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=1200&q=80",
      methods: ["DELIVERY", "SITE_DROPOFF"],
    },
    {
      categorySlug: "electrical",
      title: "Copper Cable 2.5mm (100m Roll)",
      slug: "copper-cable-2-5mm-roll",
      description: "Flame-retardant copper cable for residential and commercial electrical works.",
      unit: "ROLL",
      unitPrice: 86,
      stockQuantity: 320,
      minOrderQuantity: 2,
      imageUrl: "https://images.unsplash.com/photo-1611270634834-6e4f4f3b9d9f?w=1200&q=80",
      methods: ["DELIVERY", "PICKUP"],
    },
  ];

  for (const item of catalog) {
    await prisma.product.create({
      data: {
        sellerId: sellerProfile.id,
        createdById: sellerUser.id,
        categoryId: bySlug.get(item.categorySlug)!,
        title: item.title,
        slug: item.slug,
        description: item.description,
        unit: item.unit,
        unitPrice: item.unitPrice,
        stockQuantity: item.stockQuantity,
        minOrderQuantity: item.minOrderQuantity,
        imageUrl: item.imageUrl,
        fulfillmentOptions: {
          create: item.methods.map((method) => ({ method })),
        },
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
