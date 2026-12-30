'use strict';
// Second half of researcher-url-guard.sh, run only after its string checks passed. Reads the hook
// input on stdin and prints one word: ok, private or error. The shell part decides by the word, not
// by the exit status, because a DNS question that hangs is ended by killing this process.
const dns = require('dns');
const fs = require('fs');
const net = require('net');

const DNS_MS = 4000;
// IPv4: refused when in one of these ranges.
const V4_REFUSED = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['168.63.129.16', 32], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
];
// IPv6: only global unicast (2000::/3) is allowed, less the ranges below. Loopback, link-local,
// unique local and multicast lie outside 2000::/3. Two forms are judged by the IPv4 address they
// carry instead: IPv4-mapped (::ffff:0:0/96) and NAT64's well-known prefix (64:ff9b::/96), so that a
// DNS64 network works.
const V6_REFUSED = [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3ffe::', 16], ['3fff::', 20]];

// The IPv4 address inside one of those two forms, read from the URL parser's one canonical spelling.
function carried(address) {
  const [head, tail] = new URL(`http://[${address}]`).hostname.slice(1, -1).split('::');
  const part = (text) => (text ? text.split(':').map((group) => parseInt(group, 16)) : []);
  const g = tail === undefined ? part(head)
    : [...part(head), ...Array(8 - part(head).length - part(tail).length).fill(0), ...part(tail)];
  const zero = (from, to) => g.slice(from, to).every((x) => x === 0);
  const mapped = zero(0, 5) && g[5] === 0xffff;
  const nat64 = g[0] === 0x64 && g[1] === 0xff9b && zero(2, 6);
  return mapped || nat64 ? [g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255].join('.') : null;
}

function isPublic(address) {
  const inside = (ranges, type) => {
    const list = new net.BlockList();
    for (const [base, bits] of ranges) list.addSubnet(base, bits, type);
    return list.check(address, type);
  };
  const family = net.isIP(address);
  if (family === 4) return !inside(V4_REFUSED, 'ipv4');
  if (family !== 6 || address.includes('%')) return false;
  const v4 = carried(address);
  if (v4) return isPublic(v4);
  return inside([['2000::', 3]], 'ipv6') && !inside(V6_REFUSED, 'ipv6');
}

// An error or no answer within ms gives no address: then the string checks alone decide.
function lookup(host, ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ list: [], hung: true }), ms);
    dns.lookup(host, { all: true }, (error, list) => {
      clearTimeout(timer);
      resolve({ list: error ? [] : list });
    });
  });
}

async function judge(raw, ms = DNS_MS) {
  const url = JSON.parse(raw).tool_input.url;
  // The shell part read the address from the raw text. Go on only if the tool gets that address.
  const seen = /"url":"([^"\\]*)"/.exec(raw);
  if (typeof url !== 'string' || !seen || seen[1] !== url) return { word: 'error' };
  const parsed = new URL(url);
  const host = parsed.hostname;
  // As in the shell part: the scheme's own port may be written out and is not part of the host.
  const own = parsed.protocol === 'https:' ? ':443' : ':80';
  let written = url.split('//')[1].split(/[/?#]/)[0].toLowerCase();
  if (written.endsWith(own)) written = written.slice(0, -own.length);
  if (host !== written) return { word: 'error' };
  const { list, hung } = await lookup(host, ms);
  return { word: list.every((entry) => isPublic(entry.address)) ? 'ok' : 'private', hung };
}

function say({ word, hung }) {
  fs.writeSync(1, word);
  // process.exit waits for a DNS thread that still hangs; a kill does not.
  if (hung) process.kill(process.pid, 'SIGKILL');
  process.exit(0);
}

function main() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { raw += chunk; });
  process.stdin.on('end', () => judge(raw).then(say, () => say({ word: 'error' })));
}

module.exports = { isPublic, judge };
if (require.main === module) main();
