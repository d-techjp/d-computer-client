import "server-only";

import {
  publicTiktokVideoListSchema,
  type PublicTiktokVideo,
} from "@/features/home/api/tiktok-video.schema";
import { backendFetch } from "@/server/lib/backend-fetch";

/** Reads the admin-managed, active TikTok videos in their configured display order. */
export async function listTiktokVideos(): Promise<PublicTiktokVideo[]> {
  // Admin-managed content with no price or stock in it: a minute of staleness is invisible.
  const data = await backendFetch<unknown>("/tiktok-videos", undefined, {
    next: { revalidate: 60 },
  });
  return publicTiktokVideoListSchema.parse(data);
}
