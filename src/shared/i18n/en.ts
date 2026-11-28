import { EN_PARTS } from './en/index';
import { DATA } from './en/data';
export const EN_DATA: Record<string, string> = DATA;
/** Arabic sentence -> English. Split by area in ./en/*.ts. */
export const EN: Record<string, string> = Object.assign({}, ...EN_PARTS);
