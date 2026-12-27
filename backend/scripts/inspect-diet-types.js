import prisma from "../src/config/database.js";

try {
    const values = await prisma.dish.groupBy({
        by: ["vegType"],
        _count: {
            _all: true
        }
    });

    console.log("\nActual dietary values in database:\n");
    console.table(values);
} catch (error) {
    console.error(error);
} finally {
    await prisma.$disconnect();
}
