import { catalogFromShards, type CatalogStorage } from "./catalog";

const endpoint = "https://firestore.googleapis.com/v1/projects/flybrary-2dogz/databases/(default)/documents/catalogShards";

// The older Sites app has no Firebase SDK. It reads the same public catalog on page load.
export const publicCatalogStorage: CatalogStorage = {
  subscribe(onData, onError) {
    const controller = new AbortController();
    void (async () => {
      try {
        const shards: unknown[] = [];
        let pageToken = "";
        do {
          const url = new URL(endpoint);
          url.searchParams.set("pageSize", "100");
          if (pageToken) url.searchParams.set("pageToken", pageToken);
          const response = await fetch(url, { cache: "no-store", signal: controller.signal });
          if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);
          const page = await response.json() as {
            documents?: { fields: { payload: { stringValue: string } } }[];
            nextPageToken?: string;
          };
          for (const doc of page.documents ?? []) shards.push(JSON.parse(doc.fields.payload.stringValue));
          pageToken = page.nextPageToken ?? "";
        } while (pageToken);
        onData(catalogFromShards(shards));
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Shared catalog could not be loaded", error);
          onError();
        }
      }
    })();
    return () => controller.abort();
  },
};
