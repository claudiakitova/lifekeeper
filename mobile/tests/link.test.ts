// Send to my phone: which links the app takes a file from.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromComputer, homeNetwork, isLifeFile } from '../src/core/link.ts';

test('only addresses on a home network', () => {
  for (const host of ['192.168.1.10', '10.0.0.5', '172.16.0.1', '172.31.255.254', 'mira-pc.local']) assert.ok(homeNetwork(host), host);
  for (const host of ['8.8.8.8', '172.32.0.1', '172.15.9.9', '127.0.0.1', '169.254.1.1', '192.169.0.1', '192.168.1.300', 'example.com', 'local'])
    assert.ok(!homeNetwork(host), host);
});

test('a link from the computer, and nothing else', () => {
  assert.deepEqual(fromComputer('http://192.168.1.10:53172/c2qz5h7zf7/my-life.selfkeeper.json'), {
    url: 'http://192.168.1.10:53172/c2qz5h7zf7/my-life.selfkeeper.json',
    host: '192.168.1.10',
    name: 'my-life.selfkeeper.json',
  });
  assert.equal(fromComputer('http://10.0.0.2:8000/abc/Mira%20Novak.selfkeeper.json')?.name, 'Mira Novak.selfkeeper.json');
  // made before the name changed
  assert.equal(fromComputer('http://10.0.0.2:8000/abc/my-life.lifekeeper.json')?.name, 'my-life.lifekeeper.json');
  for (const link of [
    undefined,
    '',
    'https://192.168.1.10/abc/my-life.selfkeeper.json', // the computer offers plain http on the home network
    'http://evil.example.com/abc/my-life.selfkeeper.json',
    'http://192.168.1.10:53172/c2qz5h7zf7/photo.jpg',
    'http://192.168.1.10:53172/c2qz5h7zf7/my-life.selfkeeper.json?x=1',
    'http://192.168.1.10:53172/c2qz5h7zf7/%E0%A4%A.selfkeeper.json',
    'file:///etc/my-life.selfkeeper.json',
  ])
    assert.equal(fromComputer(link), null, String(link));
  assert.ok(isLifeFile('my-life.selfkeeper.json') && isLifeFile('my-life.lifekeeper.json') && !isLifeFile('result.json'));
});
