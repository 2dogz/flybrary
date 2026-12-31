import { collection, onSnapshot, type Firestore } from "firebase/firestore";
import { catalogFromShards, type CatalogStorage } from "../app/catalog";

export function catalogStorage(db: Firestore): CatalogStorage {
  return {
    subscribe(onData, onError) {
      return onSnapshot(collection(db, "catalogShards"), snapshot => {
        try {
          if (snapshot.empty && snapshot.metadata.fromCache) return;
          const shards = snapshot.docs.map(doc => JSON.parse(doc.data().payload));
          onData(catalogFromShards(shards));
        } catch (error) {
          console.error("Shared catalog could not be loaded", error);
          onError();
        }
      }, error => {
        console.error("Shared catalog subscription failed", error);
        onError();
      });
    },
  };
}
