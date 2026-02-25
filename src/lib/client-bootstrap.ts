import { BootstrapPayload } from "@/lib/types";

let bootstrapCache: BootstrapPayload | null = null;
let bootstrapRequest: Promise<BootstrapPayload | null> | null = null;

export async function getBootstrap(force = false) {
  if (!force && bootstrapCache) {
    return bootstrapCache;
  }

  if (!force && bootstrapRequest) {
    return bootstrapRequest;
  }

  bootstrapRequest = fetch("/api/bootstrap")
    .then(async (response) => {
      if (response.status === 401) {
        bootstrapCache = null;
        return null;
      }

      if (!response.ok) {
        throw new Error("Failed to load workspace data");
      }

      const payload = (await response.json()) as BootstrapPayload;
      bootstrapCache = payload;
      return payload;
    })
    .finally(() => {
      bootstrapRequest = null;
    });

  return bootstrapRequest;
}

export function clearBootstrapCache() {
  bootstrapCache = null;
}
