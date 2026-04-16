import { ensembleDataProvider } from "./ensembledata";
import { scrapeCreatorsProvider } from "./scrapecreators";
import { DataProvider, ProviderName } from "./types";

export type { DataProvider, ProviderName };

/**
 * Returns the configured data provider. Defaults to scrapecreators.
 * Set DATA_PROVIDER=ensembledata in .env.local to fall back.
 */
export function getProvider(): DataProvider {
  const name = (process.env.DATA_PROVIDER || "scrapecreators") as ProviderName;
  if (name === "ensembledata") return ensembleDataProvider;
  return scrapeCreatorsProvider;
}
