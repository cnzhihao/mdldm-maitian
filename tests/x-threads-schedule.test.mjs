// X、Threads 定时回读：X 2026-12 起中文 12 小时制（「将于 … 下午8:00 发布」）；Threads 网页定时提示一周内只写星期几
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maitian-sched-'));
process.env.MAITIAN_CONFIG = path.join(dir, 'config.json');
process.env.MAITIAN_DB = path.join(dir, 'hub.db');
fs.writeFileSync(process.env.MAITIAN_CONFIG, JSON.stringify({ web: { port: 0, key: 't' }, manual: [], auto: ['x', 'threads'] }));
const { xScheduleOk, threadsWhenOk } = await import('../src/checks.mjs');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const ISO = '2026-12-26T20:00:00+08:00';

test('X 定时：英文、中文 12 小时制都认，时间或日期不对就不认', () => {
  assert.equal(xScheduleOk('Will send on Sat, Dec 26, 2026 at 8:00 PM', ISO), true);
  assert.equal(xScheduleOk('将于 2026年12月26日周六 下午8:00 发布', ISO), true);
  assert.equal(xScheduleOk('将于 2026年12月26日周六 20:00 发布', ISO), true);
  assert.equal(xScheduleOk('将于 2026年12月26日周六 上午8:00 发布', ISO), false);
  assert.equal(xScheduleOk('将于 2026年12月26日周六 下午8:05 发布', ISO), false);
  assert.equal(xScheduleOk('将于 2026年12月23日周三 下午12:39 发布', ISO), false);
  assert.equal(xScheduleOk('', ISO), false);
});

test('Threads 定时：带日期的写法、一周内只写星期几的写法', () => {
  const now = Date.parse('2026-12-23T12:00:00+08:00');
  assert.equal(threadsWhenOk('发布时间：12月30日周三GMT+8 20:00', '2026-12-30T20:00:00+08:00', now), true);
  assert.equal(threadsWhenOk('发布时间：星期六GMT+8 20:00', ISO, now), true);
  assert.equal(threadsWhenOk('发布时间：星期日GMT+8 20:00', ISO, now), false);
  assert.equal(threadsWhenOk('发布时间：星期六GMT+8 13:00', ISO, now), false);
  assert.equal(threadsWhenOk('发布时间：星期六GMT-8 20:00', ISO, now), false);
  assert.equal(threadsWhenOk('发布时间：星期六GMT+8 20:00', ISO, Date.parse('2026-12-10T12:00:00+08:00')), false);
  assert.equal(threadsWhenOk('', ISO, now), false);
});
