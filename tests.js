'use strict';

const assert = require('assert');
const lib = require('./lib.js');

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (error) {
    failures.push({ name, error });
    console.error('  ✗ ' + name + '\n    ' + error.message);
  }
}

console.log('Dev-Detective pure logic tests');

test('normalizes whitespace and a leading @', () => {
  assert.strictEqual(lib.normalizeUsername('  @OctoCat  '), 'OctoCat');
});

test('accepts a normal GitHub username', () => {
  assert.deepStrictEqual(lib.validateUsername('octocat'), { valid: true, username: 'octocat', error: '' });
});

test('accepts a 39-character username', () => {
  const username = 'a'.repeat(39);
  assert.strictEqual(lib.validateUsername(username).valid, true);
});

test('rejects an empty username', () => {
  assert.strictEqual(lib.validateUsername('   ').valid, false);
  assert.match(lib.validateUsername('').error, /Enter/);
});

test('rejects invalid characters', () => {
  assert.strictEqual(lib.validateUsername('bad_user').valid, false);
  assert.strictEqual(lib.validateUsername('bad user').valid, false);
});

test('rejects leading and trailing hyphens', () => {
  assert.strictEqual(lib.validateUsername('-octocat').valid, false);
  assert.strictEqual(lib.validateUsername('octocat-').valid, false);
});

test('rejects usernames longer than 39 characters', () => {
  assert.strictEqual(lib.validateUsername('a'.repeat(40)).valid, false);
});

test('builds an encoded GitHub user URL', () => {
  assert.strictEqual(lib.userUrl('octo cat'), 'https://api.github.com/users/octo%20cat');
});

test('formats an ISO timestamp in human-readable form', () => {
  assert.strictEqual(lib.formatDate('2023-01-25T12:00:00Z'), '25 Jan 2023');
});

test('handles missing and invalid dates safely', () => {
  assert.strictEqual(lib.formatDate(''), 'Not available');
  assert.strictEqual(lib.formatDate('not-a-date'), 'Not available');
});

test('sorts repositories by latest activity and returns five', () => {
  const repos = [
    { name: 'old', pushed_at: '2020-01-01T00:00:00Z' },
    { name: 'newest', pushed_at: '2024-01-01T00:00:00Z' },
    { name: 'middle', pushed_at: '2022-01-01T00:00:00Z' },
    { name: 'fourth', pushed_at: '2021-01-01T00:00:00Z' },
    { name: 'fifth', pushed_at: '2019-01-01T00:00:00Z' },
    { name: 'sixth', pushed_at: '2018-01-01T00:00:00Z' }
  ];
  const result = lib.getLatestRepos(repos, 5);
  assert.deepStrictEqual(result.map((repo) => repo.name), ['newest', 'middle', 'fourth', 'old', 'fifth']);
  assert.strictEqual(repos[0].name, 'old', 'input array must not be mutated');
});

test('falls back to updated_at when pushed_at is absent', () => {
  const repos = [{ name: 'a', updated_at: '2023-01-01T00:00:00Z' }, { name: 'b', updated_at: '2024-01-01T00:00:00Z' }];
  assert.strictEqual(lib.getLatestRepos(repos, 1)[0].name, 'b');
});

test('returns an empty list for invalid repository input', () => {
  assert.deepStrictEqual(lib.getLatestRepos(null), []);
});

test('reduces stargazers_count into a total', () => {
  assert.strictEqual(lib.totalStars([{ stargazers_count: 10 }, { stargazers_count: 5 }, { stargazers_count: '2' }]), 17);
});

test('ignores missing, invalid, and negative star counts', () => {
  assert.strictEqual(lib.totalStars([{}, { stargazers_count: 'nope' }, { stargazers_count: -4 }]), 0);
});

test('compares two repository arrays and identifies a winner', () => {
  const result = lib.compareStarTotals([{ stargazers_count: 20 }], [{ stargazers_count: 8 }, { stargazers_count: 4 }]);
  assert.deepStrictEqual(result, { aTotal: 20, bTotal: 12, winner: 'a' });
});

test('identifies a tie', () => {
  assert.strictEqual(lib.compareStarTotals([{ stargazers_count: 4 }], [{ stargazers_count: 4 }]).winner, 'tie');
});

test('ApiError retains status and details', () => {
  const error = new lib.ApiError('Missing', 404, { message: 'Not Found' });
  assert.strictEqual(error.status, 404);
  assert.strictEqual(error.details.message, 'Not Found');
  assert.strictEqual(error.name, 'ApiError');
});

console.log('\n' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) process.exitCode = 1;
