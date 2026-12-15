// One short crossing per tide. Use the scene clock so an offscreen visit
// can't trigger the reaction. Give the first boat a moment to settle.
let arrival: number | null = null;
export const fin = { value: -1 };
export function pass(time:number, active:boolean) {
  if(!active) {arrival=null;fin.value=-1;return;}
  arrival ??= time;
  const age=(time-arrival)%36;
  fin.value=age>6 && age<12 ? (age-6)/6 : -1;
}
export function surprise(){
  const p = (fin.value-.22)*7;
  return p>0 && p<1 ? Math.sin(Math.PI*p) : 0;
}
