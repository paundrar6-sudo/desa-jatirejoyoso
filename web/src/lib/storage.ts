export interface StoredMedia {
  body: ArrayBuffer;
  contentType: string;
}

export interface MediaStore {
  put(key: string, body: ArrayBuffer, contentType: string): Promise<void>;
  get(key: string): Promise<StoredMedia | null>;
  delete(key: string): Promise<void>;
}

interface MediaMetadata {
  contentType?: string;
}

const READ_CACHE_TTL_SECONDS = 60;

class KvMediaStore implements MediaStore {
  constructor(private readonly namespace: KVNamespace) {}

  async put(key: string, body: ArrayBuffer, contentType: string): Promise<void> {
    await this.namespace.put(key, body, { metadata: { contentType } satisfies MediaMetadata });
  }

  async get(key: string): Promise<StoredMedia | null> {
    const result = await this.namespace.getWithMetadata<MediaMetadata>(key, {
      type: 'arrayBuffer',
      cacheTtl: READ_CACHE_TTL_SECONDS,
    });
    if (!result.value) return null;
    return {
      body: result.value,
      contentType: result.metadata?.contentType ?? 'application/octet-stream',
    };
  }

  async delete(key: string): Promise<void> {
    await this.namespace.delete(key);
  }
}

export function getMediaStore(env: Cloudflare.Env): MediaStore {
  return new KvMediaStore(env.MEDIA);
}
