
import "dotenv/config";

import prisma from "../src/config/database.js";

import { parse } from "csv-parse/sync";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// --------------------------------------------------
// 1. CONFIGURATION
// --------------------------------------------------

const RESTAURANTS_CSV = fileURLToPath(
    new URL("../../dataset/extracted/restaurants.csv", import.meta.url)
);

const DISHES_CSV = fileURLToPath(
    new URL("../../dataset/extracted/dishes.csv", import.meta.url)
);

const BATCH_SIZE = 500;

const EXPECTED_RESTAURANTS = 120;
const EXPECTED_DISHES = 3000;

const VALID_ALLERGENS = new Set([
    "dairy",
    "egg",
    "gluten",
    "peanut",
    "shellfish",
    "soy",
    "tree_nut"
]);

// --------------------------------------------------
// 2. CSV READER
// --------------------------------------------------

async function readCSV(filePath) {
    const fileContent = await readFile(filePath, "utf8");

    const records = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true
    });

    if (records.length === 0) {
        throw new Error(`CSV file is empty: ${filePath}`);
    }

    return records;
}

// --------------------------------------------------
// 3. VALIDATION HELPERS
// --------------------------------------------------

function validateHeaders(records, requiredHeaders, fileName) {
    const actualHeaders = Object.keys(records[0]);

    const missingHeaders = requiredHeaders.filter(
        (header) => !actualHeaders.includes(header)
    );

    if (missingHeaders.length > 0) {
        throw new Error(
            `${fileName} is missing columns: ${missingHeaders.join(", ")}`
        );
    }
}

function requiredString(value, fieldName, recordId) {
    if (typeof value !== "string" || value.trim() === "") {
        throw new Error(
            `Invalid ${fieldName} in record ${recordId}`
        );
    }

    return value.trim();
}

function parseNumber(value, fieldName, recordId) {
    if (value === undefined || value === null || value.trim() === "") {
        throw new Error(
            `Missing ${fieldName} in record ${recordId}`
        );
    }

    const result = Number(value);

    if (!Number.isFinite(result)) {
        throw new Error(
            `Invalid number for ${fieldName} in record ${recordId}: ${value}`
        );
    }

    return result;
}

function parseInteger(value, fieldName, recordId) {
    const result = parseNumber(value, fieldName, recordId);

    if (!Number.isInteger(result)) {
        throw new Error(
            `${fieldName} must be an integer in record ${recordId}`
        );
    }

    return result;
}

function parseBoolean(value, fieldName, recordId) {
    const normalized = String(value).trim().toLowerCase();

    if (normalized === "true" || normalized === "1") {
        return true;
    }

    if (normalized === "false" || normalized === "0") {
        return false;
    }

    throw new Error(
        `Invalid boolean for ${fieldName} in record ${recordId}: ${value}`
    );
}

function validateUniqueIds(records, fieldName) {
    const ids = new Set();

    for (const record of records) {
        const id = record.id;

        if (ids.has(id)) {
            throw new Error(
                `Duplicate ${fieldName} found: ${id}`
            );
        }

        ids.add(id);
    }
}

function chunkArray(array, size) {
    const chunks = [];

    for (let i = 0; i < array.length; i += size) {
        chunks.push(array.slice(i, i + size));
    }

    return chunks;
}

// --------------------------------------------------
// 4. ALLERGEN NORMALIZATION
// --------------------------------------------------

function parseAllergens(value, dishId) {
    // Empty metadata means UNKNOWN.
    // It does NOT mean that the dish is allergen-free.

    if (value === undefined || value === null || value.trim() === "") {
        return {
            metadataKnown: false,
            allergens: []
        };
    }

    const allergens = [
        ...new Set(
            value
                .split(";")
                .map((item) => item.trim().toLowerCase())
                .filter(Boolean)
        )
    ];

    if (allergens.length === 0) {
        throw new Error(
            `Invalid allergen metadata for dish ${dishId}`
        );
    }

    for (const allergen of allergens) {
        if (!VALID_ALLERGENS.has(allergen)) {
            throw new Error(
                `Unknown allergen "${allergen}" in dish ${dishId}`
            );
        }
    }

    return {
        metadataKnown: true,
        allergens
    };
}

// --------------------------------------------------
// 5. TRANSFORM RESTAURANT CSV DATA
// --------------------------------------------------

function transformRestaurants(records) {
    return records.map((record) => {
        const id = requiredString(record.id, "id", record.id);

        return {
            id,

            name: requiredString(record.name, "name", id),

            city: requiredString(record.city, "city", id),

            cuisine: requiredString(record.cuisine, "cuisine", id),

            description: requiredString(
                record.description,
                "description",
                id
            ),

            lat: parseNumber(record.lat, "lat", id),

            lng: parseNumber(record.lng, "lng", id),

            rating: parseNumber(record.rating, "rating", id),

            openHours: requiredString(
                record.open_hours,
                "open_hours",
                id
            ),

            isOpen: parseBoolean(record.is_open, "is_open", id),

            priceBand: parseInteger(record.price_band, "price_band", id)
        };
    });
}

// --------------------------------------------------
// 6. TRANSFORM DISH CSV DATA
// --------------------------------------------------

function transformDishes(records) {
    return records.map((record) => {
        const id = requiredString(record.id, "id", record.id);

        const allergenData = parseAllergens(
            record.allergens,
            id
        );

        return {
            id,

            restaurantId: requiredString(
                record.restaurant_id,
                "restaurant_id",
                id
            ),

            name: requiredString(record.name, "name", id),

            vegType: requiredString(
                record.veg_type,
                "veg_type",
                id
            ),

            jainFriendly: parseBoolean(
                record.jain_friendly,
                "jain_friendly",
                id
            ),

            spiceLevel: parseInteger(
                record.spice_level,
                "spice_level",
                id
            ),

            price: parseInteger(record.price, "price", id),

            prepMinutes: parseInteger(
                record.prep_minutes,
                "prep_minutes",
                id
            ),

            rating: parseNumber(record.rating, "rating", id),

            allergenMetadataKnown: allergenData.metadataKnown,

            allergens: allergenData.allergens
        };
    });
}

// --------------------------------------------------
// 7. VALIDATE RELATIONSHIPS
// --------------------------------------------------

function validateRestaurantRelationships(restaurants, dishes) {
    const restaurantIds = new Set(
        restaurants.map((restaurant) => restaurant.id)
    );

    for (const dish of dishes) {
        if (!restaurantIds.has(dish.restaurantId)) {
            throw new Error(
                `Dish ${dish.id} references missing restaurant ${dish.restaurantId}`
            );
        }
    }
}

// --------------------------------------------------
// 8. DATABASE INSERTION HELPERS
// --------------------------------------------------

async function insertRestaurants(tx, restaurants) {
    for (const batch of chunkArray(restaurants, BATCH_SIZE)) {
        await tx.restaurant.createMany({
            data: batch,
            skipDuplicates: true
        });
    }

    console.log("Restaurants imported successfully.");
}

async function insertAllergens(tx) {
    const allergens = [...VALID_ALLERGENS].map((name) => ({
        name
    }));

    await tx.allergen.createMany({
        data: allergens,
        skipDuplicates: true
    });

    const databaseAllergens = await tx.allergen.findMany({
        select: {
            id: true,
            name: true
        }
    });

    const allergenMap = new Map(
        databaseAllergens.map((allergen) => [
            allergen.name,
            allergen.id
        ])
    );

    for (const name of VALID_ALLERGENS) {
        if (!allergenMap.has(name)) {
            throw new Error(
                `Allergen missing from database: ${name}`
            );
        }
    }

    console.log("Allergen categories imported successfully.");

    return allergenMap;
}

async function insertDishes(tx, dishes) {
    const dishRows = dishes.map((dish) => {
        const {
            allergens,
            ...databaseFields
        } = dish;

        return databaseFields;
    });

    for (const batch of chunkArray(dishRows, BATCH_SIZE)) {
        await tx.dish.createMany({
            data: batch,
            skipDuplicates: true
        });
    }

    console.log("Dishes imported successfully.");
}

async function insertDishAllergens(tx, dishes, allergenMap) {
    const relationships = [];

    for (const dish of dishes) {
        for (const allergenName of dish.allergens) {
            const allergenId = allergenMap.get(allergenName);

            if (!allergenId) {
                throw new Error(
                    `Allergen ID not found: ${allergenName}`
                );
            }

            relationships.push({
                dishId: dish.id,
                allergenId
            });
        }
    }

    for (const batch of chunkArray(relationships, BATCH_SIZE)) {
        await tx.dishAllergen.createMany({
            data: batch,
            skipDuplicates: true
        });
    }

    console.log(
        `Dish-allergen relationships imported: ${relationships.length}`
    );
}

// --------------------------------------------------
// 9. VERIFY DATABASE
// --------------------------------------------------

async function verifyDatabase(tx) {
    const [
        restaurantCount,
        dishCount,
        allergenCount,
        dishAllergenCount,
        knownAllergenCount,
        unknownAllergenCount
    ] = await Promise.all([
        tx.restaurant.count(),

        tx.dish.count(),

        tx.allergen.count(),

        tx.dishAllergen.count(),

        tx.dish.count({
            where: {
                allergenMetadataKnown: true
            }
        }),

        tx.dish.count({
            where: {
                allergenMetadataKnown: false
            }
        })
    ]);

    console.log("\n========== DATABASE VERIFICATION ==========");

    console.log(`Restaurants: ${restaurantCount}`);

    console.log(`Dishes: ${dishCount}`);

    console.log(`Allergens: ${allergenCount}`);

    console.log(`Dish-Allergen relationships: ${dishAllergenCount}`);

    console.log(`Known allergen metadata: ${knownAllergenCount}`);

    console.log(`Unknown allergen metadata: ${unknownAllergenCount}`);

    console.log("===========================================\n");

    if (restaurantCount !== EXPECTED_RESTAURANTS) {
        throw new Error(
            `Expected ${EXPECTED_RESTAURANTS} restaurants, found ${restaurantCount}`
        );
    }

    if (dishCount !== EXPECTED_DISHES) {
        throw new Error(
            `Expected ${EXPECTED_DISHES} dishes, found ${dishCount}`
        );
    }

    if (allergenCount < VALID_ALLERGENS.size) {
        throw new Error(
            "One or more allergen categories are missing."
        );
    }

    if (knownAllergenCount + unknownAllergenCount !== dishCount) {
        throw new Error(
            "Allergen metadata verification failed."
        );
    }

const orphanResult = await tx.$queryRaw`
    SELECT COUNT(*)::int AS count
    FROM "Dish" d
    LEFT JOIN "Restaurant" r
        ON d."restaurantId" = r.id
    WHERE r.id IS NULL
`;

const orphanCount = orphanResult[0].count;

    if (orphanCount !== 0) {
        throw new Error(
            `Found ${orphanCount} dishes without restaurants.`
        );
    }

    console.log("Database verification passed.");
}

// --------------------------------------------------
// 10. MAIN SEED FUNCTION
// --------------------------------------------------

async function main() {
    console.log("\nStarting Twiggy Genie database seeding...\n");

    // Read CSV files.

    console.log("Reading restaurants.csv...");
    const restaurantRecords = await readCSV(RESTAURANTS_CSV);

    console.log("Reading dishes.csv...");
    const dishRecords = await readCSV(DISHES_CSV);

    // Validate CSV headers.

    validateHeaders(
        restaurantRecords,
        [
            "id",
            "name",
            "city",
            "cuisine",
            "description",
            "lat",
            "lng",
            "rating",
            "open_hours",
            "is_open",
            "price_band"
        ],
        "restaurants.csv"
    );

    validateHeaders(
        dishRecords,
        [
            "id",
            "restaurant_id",
            "name",
            "veg_type",
            "jain_friendly",
            "spice_level",
            "allergens",
            "price",
            "prep_minutes",
            "rating"
        ],
        "dishes.csv"
    );

    // Validate expected dataset sizes.

    if (restaurantRecords.length !== EXPECTED_RESTAURANTS) {
        throw new Error(
            `Expected ${EXPECTED_RESTAURANTS} restaurants in CSV, found ${restaurantRecords.length}`
        );
    }

    if (dishRecords.length !== EXPECTED_DISHES) {
        throw new Error(
            `Expected ${EXPECTED_DISHES} dishes in CSV, found ${dishRecords.length}`
        );
    }

    // Check duplicate IDs.

    validateUniqueIds(restaurantRecords, "restaurant ID");

    validateUniqueIds(dishRecords, "dish ID");

    // Transform CSV rows into Prisma-compatible objects.

    const restaurants = transformRestaurants(restaurantRecords);

    const dishes = transformDishes(dishRecords);

    // Validate foreign-key references before inserting.

    validateRestaurantRelationships(restaurants, dishes);

    console.log("\nCSV validation successful.");

    console.log(`Restaurants to process: ${restaurants.length}`);

    console.log(`Dishes to process: ${dishes.length}`);

    const unknownMetadataCount = dishes.filter(
        (dish) => !dish.allergenMetadataKnown
    ).length;

    console.log(
        `Dishes with unknown allergen metadata: ${unknownMetadataCount}`
    );

    // Connect to PostgreSQL.

    await prisma.$connect();

    console.log("\nConnected to PostgreSQL.");

    // Import everything in one transaction.

    await prisma.$transaction(
        async (tx) => {
            await insertRestaurants(tx, restaurants);

            const allergenMap = await insertAllergens(tx);

            await insertDishes(tx, dishes);

            await insertDishAllergens(
                tx,
                dishes,
                allergenMap
            );

            await verifyDatabase(tx);
        },
        {
            maxWait: 10000,
            timeout: 30000
        }
    );

    console.log("\n===========================================");
    console.log("TWIGGY GENIE SEEDING COMPLETED SUCCESSFULLY");
    console.log("===========================================\n");
}

// --------------------------------------------------
// 11. EXECUTION AND CLEANUP
// --------------------------------------------------

main()
    .catch((error) => {
        console.error("\nDATABASE SEEDING FAILED:");

        console.error(error);

        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();

        console.log("Prisma database connection closed.");
    });
