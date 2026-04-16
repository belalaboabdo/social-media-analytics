import {
  InstagramPost,
  InstagramProfile,
  Mention,
  TikTokProfile,
  TikTokVideo,
} from "../types";

export type ProviderName = "scrapecreators" | "ensembledata";

export interface DataProvider {
  name: ProviderName;

  getInstagramProfile(username: string): Promise<{
    profile: InstagramProfile;
    posts: InstagramPost[];
  }>;

  getInstagramMentions(username: string): Promise<Mention[]>;

  getTikTokProfile(username: string): Promise<TikTokProfile>;
  getTikTokVideos(username: string): Promise<TikTokVideo[]>;
  getTikTokMentions(username: string): Promise<Mention[]>;
}
