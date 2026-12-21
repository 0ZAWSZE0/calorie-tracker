import {
  createAsyncStorageAdapter,
  type LocalStoreAdapter,
  type StorageEngine,
} from "./localStore.shared";

export * from "./localStore.shared";

export const localStore: LocalStoreAdapter = createAsyncStorageAdapter();
export const STORAGE_ENGINE: StorageEngine = localStore.engine;
