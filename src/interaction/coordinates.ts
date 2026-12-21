import {TICKS} from '../core/model.js';
export const ROW=64, DEFAULT_SCALE=64/TICKS, MIN_SCALE=0.5, MAX_SCALE=16;
export const timeAt=(x:number,scroll:number,scale:number)=>Math.max(0,(x+scroll)/scale);
export const snapTick=(time:number,step:number)=>Math.max(0,Math.round(time/Math.max(1,step))*Math.max(1,step));
export const cellAt=(time:number,step:number)=>Math.max(0,Math.floor(time/Math.max(1,step))*Math.max(1,step));
export const zoomAround=(oldScale:number,newScale:number,scroll:number,x:number)=>Math.max(0,(scroll+x)*newScale/oldScale-x);

