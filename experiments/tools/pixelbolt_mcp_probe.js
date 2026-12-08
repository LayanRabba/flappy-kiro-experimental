const { spawn } = require('node:child_process');
const p = spawn('npx', ['--yes', 'pixelbolt@0.23.0', 'mcp', '--out', '/tmp/pbmcp', '--root', '/tmp/pbmcp', '--no-skill']);
let buf = '';
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); if (m.id === 2) console.log(m.result.tools.map((t) => t.name).join(', ')); } catch (e) {} } });
setTimeout(() => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'probe', version: '0' } } }) + '\n'), 3000);
setTimeout(() => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n'), 5000);
setTimeout(() => { p.kill(); process.exit(0); }, 9000);
