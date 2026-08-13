import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Trip } from "../types";

interface TravelerDB extends DBSchema {
  trips: {
    key: string;
    value: Trip;
  };
}

const DB_NAME = "traverler-db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<TravelerDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<TravelerDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("trips")) {
          db.createObjectStore("trips", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function listTrips(): Promise<Trip[]> {
  const db = await getDb();
  const trips = await db.getAll("trips");
  return trips.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getTrip(id: string): Promise<Trip | undefined> {
  const db = await getDb();
  return db.get("trips", id);
}

export async function saveTrip(trip: Trip): Promise<void> {
  const db = await getDb();
  await db.put("trips", { ...trip, updatedAt: Date.now() });
}

export async function deleteTrip(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("trips", id);
}

export function createId(): string {
  return crypto.randomUUID();
}
