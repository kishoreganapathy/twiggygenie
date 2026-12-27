import prisma from "./src/config/database.js";

const orders = await prisma.foodOrder.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
        id: true,
        userId: true,
        status: true,
        totalAmount: true,
        createdAt: true
    }
});

console.log(JSON.stringify(orders, null, 2));
await prisma.$disconnect();
