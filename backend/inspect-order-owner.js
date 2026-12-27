import prisma from "./src/config/database.js";

const order = await prisma.foodOrder.findUnique({
    where: {
        id: "37a4970c-3b55-40ec-a543-ea947be3b899"
    },
    select: {
        id: true,
        userId: true,
        status: true
    }
});

console.log("Order ownership:");
console.log(JSON.stringify(order, null, 2));

await prisma.$disconnect();
