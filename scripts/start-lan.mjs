import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const project = fileURLToPath(new URL('../', import.meta.url));
const port = 3000;

function runNode(args) {
  const result = spawnSync(process.execPath, args, { cwd: project, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`命令执行失败（退出码 ${result.status ?? result.signal}）。`);
}

async function selectSettings(options) {
  if (options.address && (!isIPv4(options.address) || options.address === '0.0.0.0')) {
    throw new Error('请用 --address 指定电脑上一个具体的 IPv4 地址。');
  }
  const addresses = options.address
    ? [{ address: options.address }]
    : Object.entries(networkInterfaces()).flatMap(([name, entries]) =>
      entries.filter(({ family, internal }) => family === 'IPv4' && !internal)
        .map(({ address }) => ({ name, address })));
  if (!addresses.length) throw new Error('请先连上 Wi-Fi 或热点，再启动 FlowU。');

  const terminal = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  try {
    let selected = addresses[0];
    if (addresses.length > 1) {
      if (!terminal) throw new Error('检测到多个 IPv4 地址，请用 --address 指定要使用的地址。');
      addresses.forEach(({ name, address }, index) => console.log(`${index + 1}. ${name}  ${address}`));
      const answer = await terminal.question('输入课堂 Wi-Fi 或热点对应的编号，然后按回车：');
      selected = addresses[Number(answer.trim()) - 1];
    }
    if (!selected) throw new Error('没有选中有效的网络地址，请重新启动并选择正确的编号。');

    let seedDemo = options['seed-demo'];
    if (!seedDemo && terminal) {
      const answer = await terminal.question('加入 17 条课堂示例帖？输入 y 确认，直接回车跳过：');
      seedDemo = /^y(?:es)?$/i.test(answer.trim());
    }
    return { address: selected.address, seedDemo };
  } finally {
    terminal?.close();
  }
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('请先安装 Node.js 24 或更新版本。');
  const { values } = parseArgs({ options: { address: { type: 'string' }, 'seed-demo': { type: 'boolean' } } });
  const { address, seedDemo } = await selectSettings(values);
  process.chdir(project);

  if (!existsSync('.env')) {
    const template = readFileSync('.env.example', 'utf8');
    const config = template.replace(/^OTP_KEY=.*$/m, `OTP_KEY=${randomBytes(32).toString('hex')}`);
    writeFileSync('.env', config, { flag: 'wx', mode: 0o600 });
  }

  const origin = `http://${address}:${port}`;
  Object.assign(process.env, {
    FLOWU_HOST: address,
    FLOWU_ORIGIN: origin,
    FLOWU_PORT: String(port),
    FLOWU_TRUST_PROXY: '0',
  });

  runNode(['scripts/build.mjs']);
  if (seedDemo) runNode(['--env-file=.env', 'scripts/site-admin.mjs', 'seed-demo']);

  process.loadEnvFile('.env');
  console.log(`\n课堂访问地址：${origin}`);
  console.log('看到 FlowU is listening 后，可以把地址发给同一网络的同学。按 Ctrl+C 停止。\n');
  await import('../server.mjs');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
