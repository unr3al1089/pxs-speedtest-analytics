const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const file = 'index.html';
const html = fs.readFileSync(path.join(__dirname, '../www/speed-results', file), 'utf8');
assert.deepEqual([...html.matchAll(/<button id="(source\w+)"/g)].map(m => m[1]),
    ['sourceIperf', 'sourceBuffer']);
const switcher = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .find(m => m[1].includes('function initSwitcher'))[1];
for (const source of ['', 'unknown', 'iperf3', 'bufferbloat']) {
    const nodes = {};
    for (const id of ['sourceIperf','sourceBuffer','iperfPanel','bufferPanel','bufferFrame']) {
        assert.ok(html.includes('id="' + id + '"'));
        nodes[id] = {
            src: 'about:blank', style: {}, contentWindow: {},
            getAttribute(k) { return this[k]; },
            setAttribute(k,v) { this[k] = v; },
            addEventListener(k,fn) { this[k] = fn; }
        };
    }
    const origin = 'https://example.test';
    const window = {addEventListener(k,fn) { this[k] = fn; }};
    const document = {getElementById: id => nodes[id], addEventListener(k,fn) { this[k] = fn; }};
    vm.runInNewContext(switcher, {window, document, URLSearchParams, location: {origin, search:'?source='+source}});
    document.DOMContentLoaded();
    const frame = nodes.bufferFrame;
    assert.equal(nodes.iperfPanel.hidden, source === 'bufferbloat');
    if (source !== 'bufferbloat') assert.equal(frame.src, 'about:blank');
    nodes.sourceBuffer.click();
    assert.equal(nodes.bufferPanel.hidden, false);
    assert.equal(nodes.sourceBuffer['aria-pressed'], 'true');
    assert.equal(frame.src, './bufferbloat.html?embed=1');
    const message = {origin, source:frame.contentWindow, data:{type:'pxs-buffer-height', height:500}};
    window.message({...message, origin:'https://other.test'});
    assert.equal(frame.style.height, undefined);
    window.message({...message, source: {}});
    assert.equal(frame.style.height, undefined);
    window.message(message);
    assert.equal(frame.style.height, '530px');
    nodes.sourceIperf.click();
    assert.equal(nodes.bufferPanel.hidden, true);
    assert.equal(nodes.sourceIperf['aria-pressed'], 'true');
}
console.log(file, 'navigation passed');
