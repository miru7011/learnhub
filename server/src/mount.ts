import type { Queryable } from './migrate.ts';
import { migrateHub } from './migrate.ts';
import { attachHubRoutes, type HubApp } from './routes.ts';

export { migrateHub };

type Logger = { info: (obj: unknown, msg?: string) => void; error: (obj: unknown, msg?: string) => void };

export async function prepareHub(pool: Queryable, logger?: Logger): Promise<void> {
  await migrateHub(pool);
  logger?.info({}, 'learnhub tables ready');
}

export function attachLearnHub(app: HubApp, pool: Queryable, logger?: Logger): void {
  attachHubRoutes(app, pool);
  logger?.info({}, 'learnhub course routes attached');
}
