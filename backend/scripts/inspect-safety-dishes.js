import prisma from "../src/config/database.js";

try {
    const dishes = await prisma.dish.findMany({
        take: 10,
        select: {
            id: true,
            name: true,
            vegType: true,
            jainFriendly: true,
            allergenMetadataKnown: true
        }
    });

    console.table(dishes);
} finally {
    await prisma.$disconnect();
}
