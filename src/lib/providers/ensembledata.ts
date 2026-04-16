import { getInstagramUser } from "../instagram";
import { getTikTokUser, getTikTokVideos } from "../tiktok";
import { Mention } from "../types";
import { DataProvider } from "./types";

/**
 * EnsembleData provider — delegates to the existing instagram.ts/tiktok.ts
 * functions. Mention methods return empty arrays for now (out of scope for
 * this implementation pass — see plan file).
 */
export const ensembleDataProvider: DataProvider = {
  name: "ensembledata",

  async getInstagramProfile(username) {
    return getInstagramUser(username);
  },

  async getInstagramMentions(): Promise<Mention[]> {
    // Not implemented in this pass. Return empty list.
    return [];
  },

  async getTikTokProfile(username) {
    return getTikTokUser(username);
  },

  async getTikTokVideos(username) {
    return getTikTokVideos(username);
  },

  async getTikTokMentions(): Promise<Mention[]> {
    // Not implemented in this pass.
    return [];
  },
};
