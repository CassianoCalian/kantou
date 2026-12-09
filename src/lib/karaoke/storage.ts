export type OriginalTrack = {
  id: string;
  title: string;
  artist: string;
  audio: Blob;
  lyrics: string;
  createdAt: number;
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      "kantou-original-library",
      1
    );

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("tracks")) {
        request.result.createObjectStore(
          "tracks",
          { keyPath: "id" }
        );
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listTracks(): Promise<OriginalTrack[]> {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      "tracks",
      "readonly"
    );

    const request = transaction
      .objectStore("tracks")
      .getAll();

    request.onsuccess = () => {
      resolve(
        (request.result as OriginalTrack[])
          .sort((a, b) => b.createdAt - a.createdAt)
      );
    };

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => database.close();

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

export async function saveTrack(
  track: OriginalTrack
): Promise<void> {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      "tracks",
      "readwrite"
    );

    transaction.objectStore("tracks").put(track);

    transaction.oncomplete = () => {
      database.close();
      resolve();
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}

export async function removeTrack(
  id: string
): Promise<void> {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      "tracks",
      "readwrite"
    );

    transaction.objectStore("tracks").delete(id);

    transaction.oncomplete = () => {
      database.close();
      resolve();
    };

    transaction.onabort = () => {
      database.close();
      reject(transaction.error);
    };
  });
}