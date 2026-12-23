// B站封面：发布助手的 B站 适配器只上传 4:3（再勾「同步」生成 16:9），make-publish 必须把 4:3 交给它。
// 只给 16:9 时 B站一直没有封面（2026-12-22 OPC 口播 5 期）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 干净克隆没有 config.json，也没装发布助手：造一份最小配置和插件目录
const cfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'maitian-bili-cfg-'));
const pluginDir = path.join(cfgDir, 'plugin');
fs.mkdirSync(path.join(pluginDir, 'lib'), { recursive: true });
fs.writeFileSync(path.join(pluginDir, 'lib', 'publish.js'), '');
fs.writeFileSync(path.join(pluginDir, 'lib', 'bundle.js'), `
export const PLATFORMS = { bilibili: { name: 'B站' } };
export function validate(b, files = null) {
  const errors = [], warnings = [];
  const has = (p) => !files || files.has(p);
  for (const [k, p] of Object.entries(b.covers || {})) if (!has(p)) errors.push('找不到封面 ' + k + '：' + p);
  for (const p of Object.values(b.platforms || {})) for (const c of p.covers || []) if (!(b.covers || {})[c]) errors.push('封面 ' + c + ' 没有在 covers 里定义');
  return { errors, warnings };
}
`);
const cfgPath = path.join(cfgDir, 'config.json');
fs.writeFileSync(cfgPath, JSON.stringify({ name: 'B站封面用例', plugin: 'local', pluginDir, batches: [['bilibili']], manual: ['bilibili'], auto: [], web: { port: 0, key: 't' } }));
test.after(() => fs.rmSync(cfgDir, { recursive: true, force: true }));

const MD = '# 测试｜B站\n\n> 序号：1\n\n## 三、B站\n**标题：**\nB站标题\n**简介：**\n简介一行\n**标签：**\n#账号 #标签\n';

function run(covers) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'maitian-bili-'));
  try {
    fs.writeFileSync(path.join(dir, '发布素材.md'), MD);
    fs.writeFileSync(path.join(dir, '成片.mp4'), '');
    fs.mkdirSync(path.join(dir, '封面'));
    for (const name of covers) fs.writeFileSync(path.join(dir, '封面', name), '');
    const r = spawnSync(process.execPath, [path.join(ROOT, 'src/make-publish.mjs'), path.join(dir, '发布素材.md'), dir], { env: { ...process.env, MAITIAN_CONFIG: cfgPath }, encoding: 'utf8' });
    return { status: r.status, out: `${r.stdout || ''}${r.stderr || ''}`, pj: JSON.parse(fs.readFileSync(path.join(dir, 'publish.json'), 'utf8')) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('B站：4:3 在前交给发布助手，16:9 一起带上', () => {
  const r = run(['cover-3x4.png', 'cover-4x3.png', 'cover-16x9.jpg']);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(r.pj.platforms.bilibili.covers, ['4x3', '16x9']);
  assert.doesNotMatch(r.out, /B站：没有/);
});

test('B站：没有 4:3 时警告不会设封面', () => {
  const r = run(['cover-3x4.png', 'cover-16x9.jpg']);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(r.pj.platforms.bilibili.covers, ['16x9']);
  assert.match(r.out, /B站：没有 封面\/cover-4x3\.png/);
});
