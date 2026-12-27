export const PAGES = ['start', 'overview', 'findings', 'policies', 'ownership', 'compare', 'reports', 'help', 'settings', 'about'] as const;
export type Page = typeof PAGES[number];
export interface Route { page: Page; report?: string; finding?: string; findingIndex?: number; baseline?: string; current?: string }
export function parseRoute(hash: string): Route {
  const [path, search = ''] = hash.replace(/^#\/?/, '').split('?');
  const page: Page = PAGES.includes(path as Page) ? path as Page : 'start';
  const params = new URLSearchParams(search);
  const index = params.get('i');
  const findingIndex = index !== null && /^\d+$/.test(index) && Number.isSafeInteger(Number(index)) ? Number(index) : undefined;
  return {
    page,
    ...(params.has('r') && { report: params.get('r') ?? undefined }),
    ...(params.has('f') && { finding: params.get('f') ?? undefined }),
    ...(findingIndex !== undefined && { findingIndex }),
    ...(params.has('b') && { baseline: params.get('b') ?? undefined }),
    ...(params.has('c') && { current: params.get('c') ?? undefined }),
  };
}
export function routeHash(route: Route): string {
  const params = new URLSearchParams();
  if (route.report) params.set('r', route.report);
  if (route.finding) params.set('f', route.finding);
  if (route.findingIndex !== undefined) params.set('i', String(route.findingIndex));
  if (route.baseline) params.set('b', route.baseline);
  if (route.current) params.set('c', route.current);
  return `#/${route.page}${params.size ? `?${params.toString()}` : ''}`;
}
