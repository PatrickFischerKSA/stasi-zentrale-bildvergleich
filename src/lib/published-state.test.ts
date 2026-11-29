import {it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import {normalizeState} from './comparison-store';
it('ships the complete published story with independently available media',()=>{
 const raw=readFileSync('src/lib/published-state.json','utf8'),snapshot=JSON.parse(raw);
 const state=normalizeState(snapshot.state);
 expect(state.site.pages.find(p=>p.id==='home')?.blocks.length).toBe(75);
 expect(raw).not.toContain('workers.dev/media/');
 const paths=[...new Set(raw.match(/\.\/published-media\/[a-f0-9-]+\.[a-z0-9]+/g))];
 expect(paths.length).toBe(21);
 for(const path of paths)expect(existsSync('public/'+path.slice(2)),path).toBe(true);
 expect(raw).not.toContain('edit=');
});
