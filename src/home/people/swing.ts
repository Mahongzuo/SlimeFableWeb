import type {Vec} from '../../slime/types';
export interface CompanionSwing {
  rider:'player'|'partner'|null;
  seat:Vec;
  angle:number;
  reach:boolean;
  pump():void;
  reset():void;
}
