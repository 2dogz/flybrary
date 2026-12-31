import { doc, getDocFromServer, runTransaction, type Firestore } from "firebase/firestore";
import { blank, validState, type LibraryStorage, type State } from "../app/flybrary";
import { mergeStock, stockKey, validStock } from "../app/inventory-stock";
import { normalizeOwnedKeys } from "../app/material-canonical";

function decode(data: unknown): State {
  if (typeof data !== "string") throw new Error("Invalid saved library.");
  const state: unknown = JSON.parse(data);
  if (!validState(state)) throw new Error("Invalid saved library.");
  return state;
}

export function libraryStorage(db: Firestore, userId: string): LibraryStorage {
  const ref = doc(db, "libraries", userId);
  const write = (change: (current: State) => State) => runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    const next = change(snapshot.exists() ? decode(snapshot.data().data) : blank);
    const data = JSON.stringify(next);
    if (new TextEncoder().encode(data).length > 750000) throw new Error("Library data is too large.");
    transaction.set(ref, { data });
    return next;
  });

  return {
    async load() {
      const snapshot = await getDocFromServer(ref);
      return snapshot.exists() ? decode(snapshot.data().data) : null;
    },
    save(serialized, replace) {
      const incoming = decode(serialized);
      return write(current => {
        if (replace) return incoming;
        const knownStock = new Set((incoming.stock ?? []).map(stockKey));
        const owned = new Set(normalizeOwnedKeys(incoming.owned));
        const currentOwned = new Set(normalizeOwnedKeys(current.owned));
        for (const entry of current.stock ?? []) {
          const key = stockKey(entry);
          if (!knownStock.has(key) && currentOwned.has(key)) owned.add(key);
        }
        return { ...incoming, owned: [...owned], stock: mergeStock(current.stock ?? [], incoming.stock ?? []) };
      });
    },
    addStock(stock) {
      if (!validStock(stock) || !stock.length || stock.length > 500) throw new Error("Invalid stock entries.");
      return write(current => ({
        ...current,
        stock: mergeStock(current.stock ?? [], stock),
        owned: normalizeOwnedKeys([...current.owned, ...stock.map(stockKey)]),
      }));
    },
  };
}
