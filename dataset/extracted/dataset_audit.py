
import pandas as pd
import json
from pathlib import Path

# ============================================================
# 1. FILE PATH CONFIGURATION
# ============================================================

# Get the directory containing this Python script
BASE_DIR = Path(__file__).resolve().parent

FILES = {
    "restaurants": BASE_DIR / "restaurants.csv",
    "dishes": BASE_DIR / "dishes.csv"
}

print("Dataset directory:", BASE_DIR)

# Check whether CSV files exist
for name, path in FILES.items():
    print(f"{name}: {path}")

    if not path.exists():
        raise FileNotFoundError(f"File not found: {path}")


# ============================================================
# 2. DATASET INSPECTION FUNCTION
# ============================================================

def inspect_file(name, path):

    print("\n" + "=" * 60)
    print(f"DATASET: {name.upper()}")
    print("=" * 60)

    df = pd.read_csv(path)

    print("\n1. TOTAL ROW COUNT")
    print(len(df))

    print("\n2. COLUMN NAMES")
    print(df.columns.tolist())

    print("\n3. DATA TYPES")
    print(df.dtypes.astype(str).to_dict())

    print("\n4. MISSING VALUES")
    print(df.isnull().sum().to_dict())

    print("\n5. DUPLICATE ROWS")
    print(int(df.duplicated().sum()))

    print("\n6. DUPLICATE IDs")

    if "id" in df.columns:
        duplicates = df[df["id"].duplicated(keep=False)]

        print("Duplicate ID count:", int(df["id"].duplicated().sum()))
        print(duplicates.to_string(index=False))

    print("\n7. DISTINCT VALUES")

    for column in df.columns:

        unique_count = df[column].nunique()

        if unique_count <= 30:
            print(
                f"{column}: "
                f"{df[column].dropna().unique().tolist()}"
            )

    print("\n8. NUMERIC SUMMARY")
    print(df.describe(include="number").to_string())

    return df


# ============================================================
# 3. INSPECT RESTAURANTS
# ============================================================

restaurants = inspect_file(
    "restaurants",
    FILES["restaurants"]
)


# ============================================================
# 4. INSPECT DISHES
# ============================================================

dishes = inspect_file(
    "dishes",
    FILES["dishes"]
)


# ============================================================
# 5. FOREIGN KEY VALIDATION
# ============================================================

print("\n" + "=" * 60)
print("RELATIONSHIP VALIDATION")
print("=" * 60)

restaurant_ids = set(restaurants["id"].dropna())

dish_restaurant_ids = set(
    dishes["restaurant_id"].dropna()
)

orphan_dishes = dishes[
    ~dishes["restaurant_id"].isin(restaurant_ids)
]

print("Unique restaurant IDs:", len(restaurant_ids))

print("Unique dish restaurant IDs:", len(dish_restaurant_ids))

print("Orphan dish records:", len(orphan_dishes))

print("\nOrphan dish samples:")

print(
    orphan_dishes.head(20).to_string(index=False)
)


# ============================================================
# 6. DUPLICATE NAME ANALYSIS
# ============================================================

print("\n" + "=" * 60)
print("DUPLICATE DISH NAME ANALYSIS")
print("=" * 60)

duplicate_names = dishes[
    dishes.duplicated(
        subset=["restaurant_id", "name"],
        keep=False
    )
].sort_values(["restaurant_id", "name"])

print(duplicate_names.to_string(index=False))


# ============================================================
# 7. GENERATE JSON SUMMARY
# ============================================================

report = {

    "restaurant_count": int(len(restaurants)),

    "dish_count": int(len(dishes)),

    "restaurant_columns": restaurants.columns.tolist(),

    "dish_columns": dishes.columns.tolist(),

    "restaurant_data_types": (
        restaurants.dtypes.astype(str).to_dict()
    ),

    "dish_data_types": (
        dishes.dtypes.astype(str).to_dict()
    ),

    "restaurant_missing_values": (
        restaurants.isnull().sum().to_dict()
    ),

    "dish_missing_values": (
        dishes.isnull().sum().to_dict()
    ),

    "restaurant_duplicate_ids": int(
        restaurants["id"].duplicated().sum()
    ),

    "dish_duplicate_ids": int(
        dishes["id"].duplicated().sum()
    ),

    "orphan_dishes": int(len(orphan_dishes)),

    "duplicate_dish_names": int(
        dishes.duplicated(
            subset=["restaurant_id", "name"]
        ).sum()
    )
}


# ============================================================
# 8. SAVE REPORT
# ============================================================

output_file = BASE_DIR / "dataset_audit_summary.json"

with open(output_file, "w", encoding="utf-8") as file:

    json.dump(
        report,
        file,
        indent=4,
        default=str
    )


print("\n" + "=" * 60)
print("AUDIT COMPLETED SUCCESSFULLY")
print("=" * 60)

print("Report saved to:", output_file)
