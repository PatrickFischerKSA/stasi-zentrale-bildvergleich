/** Limit background reads while keeping edits responsive. */
export function syncDelay(editor:boolean,failures=0){
 return failures ? Math.min(300_000,60_000*2**Math.min(failures-1,3)) : editor?30_000:60_000;
}
