(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DevDetectiveLib = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const API_BASE = 'https://api.github.com';
  const USERNAME_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

  class ApiError extends Error {
    constructor(message, status, details) {
      super(message);
      this.name = 'ApiError';
      this.status = status || 0;
      this.details = details || null;
    }
  }

  function normalizeUsername(value) {
    return String(value == null ? '' : value).trim().replace(/^@/, '');
  }

  function validateUsername(value) {
    const username = normalizeUsername(value);
    if (!username) {
      return { valid: false, username: '', error: 'Enter a GitHub username.' };
    }
    if (!USERNAME_PATTERN.test(username)) {
      return {
        valid: false,
        username,
        error: 'Use letters, numbers, or hyphens only (maximum 39 characters; no leading or trailing hyphen).'
      };
    }
    return { valid: true, username, error: '' };
  }

  function userUrl(username) {
    return API_BASE + '/users/' + encodeURIComponent(normalizeUsername(username));
  }

  function formatDate(value) {
    if (!value) return 'Not available';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Not available';
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(date);
  }

  function repoDate(repo) {
    if (!repo || typeof repo !== 'object') return '';
    return repo.pushed_at || repo.updated_at || repo.created_at || '';
  }

  function getLatestRepos(repos, limit) {
    if (!Array.isArray(repos)) return [];
    const count = Number.isInteger(limit) && limit >= 0 ? limit : 5;
    return repos
      .slice()
      .sort(function (a, b) {
        const aTime = new Date(repoDate(a)).getTime() || 0;
        const bTime = new Date(repoDate(b)).getTime() || 0;
        if (aTime !== bTime) return bTime - aTime;
        return String((a && a.name) || '').localeCompare(String((b && b.name) || ''));
      })
      .slice(0, count);
  }

  function totalStars(repos) {
    if (!Array.isArray(repos)) return 0;
    return repos.reduce(function (sum, repo) {
      const stars = repo && Number(repo.stargazers_count);
      return sum + (Number.isFinite(stars) && stars > 0 ? stars : 0);
    }, 0);
  }

  function compareStarTotals(reposA, reposB) {
    const aTotal = totalStars(reposA);
    const bTotal = totalStars(reposB);
    return {
      aTotal,
      bTotal,
      winner: aTotal === bTotal ? 'tie' : aTotal > bTotal ? 'a' : 'b'
    };
  }

  return {
    API_BASE,
    ApiError,
    normalizeUsername,
    validateUsername,
    userUrl,
    formatDate,
    getLatestRepos,
    totalStars,
    compareStarTotals
  };
});
