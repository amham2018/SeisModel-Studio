import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const entries = vm.runInNewContext(read('src/help-catalog.js')+'\nstudioHelpEntries');
const groups = JSON.parse(read('src/sections/09.js').split('const saGroups=')[1].split(',saCatalog=')[0]);
const menu = read('index.html').split('id="labOp"')[1].split('</select>')[0];
const expected = [
    ...groups.flatMap(group=>group.items.map(item=>'attribute:'+item.id)),
    ...Array.from(menu.matchAll(/<option value="([^"]+)"/g),m=>'operator:'+m[1])
];
assert.deepEqual(Array.from(entries,row=>row[4]).filter(Boolean).sort(),expected.sort());
for(const row of entries) {
    assert.equal(row.length,5);
    assert.ok(row.slice(0,4).every(field=>field.trim()),JSON.stringify(row));
}
console.log(entries.length,'entries including all',expected.length,'attributes and operators');
