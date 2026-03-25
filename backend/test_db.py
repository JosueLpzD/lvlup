import asyncio
from motor.motor_asyncio import AsyncIOMotorClient

async def main():
    client = AsyncIOMotorClient("mongodb://localhost:27017")
    db = client.lvlup
    
    collections = await db.list_collection_names()
    print("=== Estado actual de la DB ===")
    for col in sorted(collections):
        count = await db[col].count_documents({})
        print(f"  {col}: {count} docs")

asyncio.run(main())