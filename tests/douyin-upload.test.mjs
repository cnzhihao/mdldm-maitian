// 抖音上传页文字 → 上传状态。发布助手只看「上传过程中」消失，上传失败也会当成传完（2026-12-22 OPC 口播第 3、5 期）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maitian-dy-'));
process.env.MAITIAN_CONFIG = path.join(dir, 'config.json');
process.env.MAITIAN_DB = path.join(dir, 'hub.db');
fs.writeFileSync(process.env.MAITIAN_CONFIG, JSON.stringify({ web: { port: 0, key: 't' }, manual: ['douyin'], auto: [] }));
const { douyinUploadState } = await import('../src/checks.mjs');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('抖音上传状态：失败、进行中、完成', () => {
  assert.equal(douyinUploadState('成片.mp4\n上传失败，重新上传\n作品描述'), 'failed');
  assert.equal(douyinUploadState('上传过程中请不要刷新 58%'), 'uploading');
  assert.equal(douyinUploadState('重新上传\n预览视频\n作品描述'), 'done');
});

test('抖音上传：进度条在就一直等，直到传完或失败', async () => {
  const { douyinUpload } = await import('../src/checks.mjs');
  const seq = (...pages) => { let i = 0; return async () => pages[Math.min(i++, pages.length - 1)]; };
  const fast = { first: 0, every: 0 };
  assert.equal(await douyinUpload(0, { ...fast, text: seq('上传过程中 10%', '上传过程中 80%', '上传失败，重新上传') }), 'failed');
  assert.equal(await douyinUpload(0, { ...fast, text: seq('上传过程中 10%', '重新上传 预览') }), 'done');
  assert.equal(await douyinUpload(0, { ...fast, max: 0, text: seq('上传过程中 10%') }), 'uploading');
});
