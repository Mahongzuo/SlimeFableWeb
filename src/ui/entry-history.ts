import type {DailyMode} from '../../content/daily-modes';
import {hydrateIndex} from './entry-catalog';

type Book = typeof import('../../content/daily-modes');
let loaded: Book | undefined;
let pending: Promise<void> | undefined;

export function historyReady() {return !!loaded;}
export function loadHistory(index: DailyMode[]) {
  return pending ??= import('../../content/daily-modes').then(book=>{
    hydrateIndex(index,book.dailyModes);
    loaded=book;
  }).catch(error=>{pending=undefined;throw error;});
}
export function collectedMemories(keys:readonly string[]){return loaded!.collectedMemories(keys);}
export function imprintShapes(order:number|undefined){return loaded!.imprintShapes(order);}
