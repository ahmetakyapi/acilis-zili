import type { SearchHit } from "@/app/api/search/route";

export type CompareResponse = { term: string; hits: SearchHit[] | null };

/** Satırlar ve Enter aynı listeyi okur. Önceki sorgunun sonucu ağ
 * beklerken görünmemeli, klavyeden de seçilememeli. */
export function compareSearch(term: string, response: CompareResponse | null, symbols: readonly string[]) {
  if (!term) return { state: "empty", hits: [] } as const;
  if (response?.term !== term) return { state: "loading", hits: [] } as const;
  if (response.hits === null) return { state: "error", hits: [] } as const;
  return {
    state: "ready",
    hits: response.hits.filter((hit) => !symbols.includes(hit.symbol)).slice(0, 6),
  } as const;
}
