import { ValidationError } from "./errors";

/**
 * Gemeinsame Pagination für alle Stammdaten-Repositories (HC-02.4). Bewusst
 * Offset-Pagination, keine Cursor-Pagination (siehe Auftrag, Abschnitt 8).
 */
export type SortDirection = "asc" | "desc";

export interface PageRequest {
  limit?: number;
  offset?: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

export interface ResolvedPageRequest {
  limit: number;
  offset: number;
}

/**
 * Validiert und normalisiert eine Pagination-Anfrage. Wirft `ValidationError`
 * bei negativen Werten oder einem Limit über `MAX_PAGE_LIMIT`.
 */
export function resolvePageRequest(request?: PageRequest): ResolvedPageRequest {
  const limit = request?.limit ?? DEFAULT_PAGE_LIMIT;
  const offset = request?.offset ?? 0;

  if (!Number.isInteger(limit) || limit < 1) {
    throw new ValidationError(`limit must be a positive integer, received ${limit}`);
  }
  if (limit > MAX_PAGE_LIMIT) {
    throw new ValidationError(`limit must not exceed ${MAX_PAGE_LIMIT}, received ${limit}`);
  }
  if (!Number.isInteger(offset) || offset < 0) {
    throw new ValidationError(`offset must be a non-negative integer, received ${offset}`);
  }

  return { limit, offset };
}

/**
 * Validiert eine Sortierrichtung. Wirft `ValidationError` bei ungültigen Werten.
 */
export function resolveSortDirection(direction?: SortDirection): SortDirection {
  if (direction === undefined) {
    return "asc";
  }
  if (direction !== "asc" && direction !== "desc") {
    throw new ValidationError(`sort direction must be "asc" or "desc", received "${direction}"`);
  }
  return direction;
}
