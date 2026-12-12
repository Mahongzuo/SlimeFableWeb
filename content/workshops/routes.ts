import routes from './routes.json';
import islands from './outer-sites.json';
import type {Vec} from '../../src/slime/types';
export type WorkRoute={stations:(Vec|null)[];path:[number,number][]};
export const workRoutes=routes as unknown as Record<string,WorkRoute>;
export const islandWorksites=islands as unknown as Record<string, Record<number,Record<number,Vec>>>;
