// Run from the repository root. Check committed data before archive exclusions.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const root = 'www/speed-results/';
const data = root + 'data/';
const csv = data + 'history.csv';
const placeholder = data + 'performance/.placeholder';
const header = 'run_id,epoch,local_time,qos_state,qos_mode,qdisc,phase,server,primary_host,secondary_host,tertiary_host,streams,seconds,download_mbps,upload_mbps,p1_min_ms,p1_median_ms,p1_avg_ms,p1_p90_ms,p1_max_ms,p1_loss_pct,p1_rtt_change_ms,p1_samples,p2_min_ms,p2_median_ms,p2_avg_ms,p2_p90_ms,p2_max_ms,p2_loss_pct,p2_rtt_change_ms,p2_samples,p3_min_ms,p3_median_ms,p3_avg_ms,p3_p90_ms,p3_max_ms,p3_loss_pct,p3_rtt_change_ms,p3_samples,status,autorate_state\n';
const assets = ['index.html', 'detail.html', 'bufferbloat.html', 'results-data.js',
    'autorate-detail.js', 'bufferbloat-data.js', 'bufferbloat-ui.js',
    'pxs-speedtest-analytics.webp'].map(name => root + name);
const required = [...assets, 'README.md', 'LICENSE', 'SECURITY.md',
    'docs/pxs-speedtest-infographic.png', 'tests/navigation.test.js',
    'tests/bufferbloat.test.js', 'tests/release.test.js'];
const options = {maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']};
const git = (...args) => execFileSync('git', args, options);

function checkFiles(files, read, source) {
    const runtime = files.filter(f => f.startsWith(data) && !f.endsWith('/'));
    assert.ok(runtime.length === 2 && runtime.includes(csv) && runtime.includes(placeholder),
        source + ' must contain only the starter CSV and placeholder under data/');
    assert.ok(read(csv).equals(Buffer.from(header)), source + ' needs the exact 41-column header and no records');
    assert.ok(read(placeholder).length === 0, source + ' needs an empty performance placeholder');
    for (const file of required) {
        assert.ok(files.includes(file) && read(file).length, source + ' missing or empty ' + file);
    }
}

const revision = git('rev-parse', '--verify', 'HEAD^{commit}').toString().trim();
const readCommitted = file => git('show', revision + ':' + file);
const files = git('ls-tree', '-rz', '--name-only', revision).toString().split('\0');
checkFiles(files, readCommitted, 'Commit');
for (const file of files) {
    if (file.endsWith('.js')) new vm.Script(readCommitted(file).toString('utf8'), {filename:file});
    if (file.endsWith('.html')) {
        const html = readCommitted(file).toString('utf8');
        for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
            new vm.Script(match[1], {filename:file});
        }
    }
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'analytics-'));
try {
    const zip = path.join(tmp, 'dashboard.zip');
    git('archive', '--format=zip', '--output=' + zip, revision);
    const entries = execFileSync('unzip', ['-Z1', zip], {encoding:'utf8'}).split('\n');
    checkFiles(entries, file => execFileSync('unzip', ['-p', zip, file], options), 'Archive');
} finally {
    fs.rmSync(tmp, {recursive:true, force:true});
}
console.log('JavaScript, committed data and release archive checks passed');
