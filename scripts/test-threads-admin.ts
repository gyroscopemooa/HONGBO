import assert from 'node:assert/strict';
import { parseThreadsModeration } from '../src/lib/threads-admin-validation';
const form = (decision = 'reviewed_approve') => {
  const f = new FormData(); f.set('post_id', '41'); f.set('hash', 'a'.repeat(32)); f.set('decision', decision);
  return f;
};
assert.match(parseThreadsModeration(form('approve')).error!, /잘못된 요청/);
assert.deepEqual(parseThreadsModeration(form()), {id:41, hash:'a'.repeat(32), excluded:false});
assert.deepEqual(parseThreadsModeration(form('exclude')), {id:41, hash:'a'.repeat(32), excluded:true});
assert.ok(parseThreadsModeration(form('invalid')).error);
for (const id of ['', '0', '-1', '1.2', 'NaN', '9007199254740992']) { const f=form();f.set('post_id',id);assert.ok(parseThreadsModeration(f).error); }
for (const hash of ['', 'a'.repeat(31), 'z'.repeat(32)]) { const f=form();f.set('hash',hash);assert.ok(parseThreadsModeration(f).error); }
console.log('Threads moderation validation: 13 cases passed');
