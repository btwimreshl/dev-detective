(function () {
  'use strict';

  const Lib = window.DevDetectiveLib;
  const $ = function (id) { return document.getElementById(id); };
  const state = { singleRequest: 0, battleRequest: 0, booted: false };

  if (!Lib) {
    const status = $('app-status');
    if (status) {
      status.textContent = 'Application failed to load: DevDetectiveLib is missing.';
      status.className = 'status error';
    }
    console.error('Dev-Detective boot error: lib.js did not expose window.DevDetectiveLib.');
    return;
  }

  function clearElement(element) {
    while (element && element.firstChild) element.removeChild(element.firstChild);
  }

  function setStatus(message, type) {
    const status = $('app-status');
    if (!status) return;
    status.textContent = message;
    status.className = 'status' + (type ? ' ' + type : '');
  }

  function setBattleStatus(message, type) {
    const status = $('battle-status');
    if (!status) return;
    status.textContent = message;
    status.className = 'section-status' + (type ? ' ' + type : '');
  }

  function showFieldError(inputId, errorId, message) {
    const input = $(inputId);
    const error = $(errorId);
    if (!input || !error) return;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      error.textContent = message;
      error.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      error.textContent = '';
      error.hidden = true;
    }
  }

  function clearFieldError(inputId, errorId) {
    showFieldError(inputId, errorId, '');
  }

  function readHeader(response, name) {
    try {
      if (response.headers && typeof response.headers.get === 'function') {
        return response.headers.get(name);
      }
      if (response.headers) return response.headers[name] || response.headers[name.toLowerCase()] || null;
    } catch (error) {
      return null;
    }
    return null;
  }

  function rateLimitMessage(response) {
    const remaining = readHeader(response, 'x-ratelimit-remaining');
    const reset = Number(readHeader(response, 'x-ratelimit-reset'));
    let message = 'GitHub API rate limit reached. Wait a little and try again.';
    if (remaining === '0' && reset > 0) {
      const resetDate = new Date(reset * 1000);
      message += ' The limit resets around ' + resetDate.toLocaleString() + '.';
    }
    return message;
  }

  async function requestJson(url) {
    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/vnd.github+json' }
      });
    } catch (error) {
      throw new Lib.ApiError('Could not reach GitHub. Check your internet connection and try again.', 0, error);
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch (parseError) {
      if (response.ok) {
        throw new Lib.ApiError('GitHub returned an unreadable response. Please try again.', response.status, parseError);
      }
    }

    if (!response.ok) {
      let message = payload && payload.message ? payload.message : 'GitHub request failed (' + response.status + ').';
      if (response.status === 404) {
        message = 'User Not Found. Check the username and try again.';
      } else if (response.status === 403) {
        message = rateLimitMessage(response);
      } else if (response.status === 401) {
        message = 'GitHub rejected the request. Please try again later.';
      }
      throw new Lib.ApiError(message, response.status, payload);
    }

    if (!payload || typeof payload !== 'object') {
      throw new Lib.ApiError('GitHub returned an unexpected response.', response.status, payload);
    }
    return payload;
  }

  function safeExternalUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(String(value));
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : '';
    } catch (error) {
      return '';
    }
  }

  function portfolioUrl(value) {
    if (!value || !String(value).trim()) return '';
    let candidate = String(value).trim();
    if (!/^https?:\/\//i.test(candidate)) candidate = 'https://' + candidate;
    return safeExternalUrl(candidate);
  }

  function reposUrlFor(profile, username) {
    const candidate = profile && profile.repos_url
      ? profile.repos_url
      : Lib.API_BASE + '/users/' + encodeURIComponent(username) + '/repos';
    let url;
    try {
      url = new URL(candidate);
    } catch (error) {
      throw new Lib.ApiError('GitHub returned an invalid repositories URL.', 0);
    }
    if (url.protocol !== 'https:' || url.hostname !== 'api.github.com') {
      throw new Lib.ApiError('GitHub returned an unsafe repositories URL.', 0);
    }
    url.searchParams.set('per_page', '100');
    url.searchParams.set('sort', 'updated');
    url.searchParams.set('direction', 'desc');
    return url.toString();
  }

  async function fetchProfileAndRepos(username, options) {
    const validation = Lib.validateUsername(username);
    if (!validation.valid) throw new Lib.ApiError(validation.error, 0);

    const profile = await requestJson(Lib.userUrl(validation.username));
    let repos = [];
    let reposError = null;
    try {
      const repoPayload = await requestJson(reposUrlFor(profile, validation.username));
      if (!Array.isArray(repoPayload)) {
        throw new Lib.ApiError('GitHub returned an invalid repository list.', 0);
      }
      repos = repoPayload;
    } catch (error) {
      reposError = error;
      if (options && options.requireRepos) throw error;
    }
    return { profile, repos, reposError, username: validation.username };
  }

  function errorTitle(error) {
    if (error && error.status === 404) return 'User Not Found';
    if (error && error.status === 403) return 'GitHub API rate limit reached';
    if (error && error.status === 401) return 'GitHub authentication error';
    return 'Unable to load GitHub data';
  }

  function errorMessage(error) {
    return error && error.message ? error.message : 'Please try again in a moment.';
  }

  function errorSummary(error) {
    const title = errorTitle(error);
    const message = errorMessage(error);
    return message.toLowerCase().startsWith(title.toLowerCase()) ? message : title + '. ' + message;
  }

  function renderProfile(profile) {
    const card = $('profile-card');
    $('profile-loading').hidden = true;
    $('profile-error').hidden = true;
    $('profile-empty').hidden = true;
    card.hidden = false;

    const avatarUrl = safeExternalUrl(profile.avatar_url);
    const avatar = $('profile-avatar');
    if (avatarUrl) {
      avatar.src = avatarUrl;
      avatar.alt = (profile.name || profile.login || 'GitHub user') + ' avatar';
      avatar.hidden = false;
    } else {
      avatar.removeAttribute('src');
      avatar.alt = '';
      avatar.hidden = true;
    }

    $('profile-username').textContent = '@' + (profile.login || 'unknown');
    $('profile-name').textContent = profile.name || profile.login || 'GitHub user';
    $('profile-bio').textContent = profile.bio || 'No bio provided.';
    $('profile-joined').textContent = Lib.formatDate(profile.created_at);
    $('profile-repos-count').textContent = Number.isFinite(Number(profile.public_repos))
      ? String(Number(profile.public_repos))
      : 'Not available';

    const profileLink = $('profile-link');
    const profileUrl = safeExternalUrl(profile.html_url);
    if (profileUrl) {
      profileLink.href = profileUrl;
      profileLink.hidden = false;
    } else {
      profileLink.removeAttribute('href');
      profileLink.hidden = true;
    }

    const portfolio = $('profile-portfolio');
    clearElement(portfolio);
    const website = portfolioUrl(profile.blog);
    if (website) {
      const link = document.createElement('a');
      link.href = website;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Visit portfolio';
      portfolio.appendChild(link);
    } else {
      portfolio.textContent = 'Not provided';
    }
  }

  function renderProfileError(error) {
    $('profile-loading').hidden = true;
    $('profile-card').hidden = true;
    $('profile-empty').hidden = true;
    $('repos-section').hidden = true;
    const box = $('profile-error');
    box.hidden = false;
    box.textContent = errorSummary(error);
    setStatus(errorSummary(error), 'error');
  }

  function makeMetaItem(label, value) {
    const item = document.createElement('span');
    const strong = document.createElement('strong');
    strong.textContent = label + ': ';
    item.appendChild(strong);
    item.appendChild(document.createTextNode(value));
    return item;
  }

  function renderRepos(repos, reposError) {
    const section = $('repos-section');
    const list = $('repos-list');
    const empty = $('repos-empty');
    const status = $('repos-status');
    section.hidden = false;
    clearElement(list);
    empty.hidden = true;
    empty.textContent = '';

    if (reposError) {
      status.textContent = 'Profile loaded, but repositories could not be fetched.';
      empty.hidden = false;
      empty.textContent = errorSummary(reposError);
      return;
    }

    const latest = Lib.getLatestRepos(repos, 5);
    if (!latest.length) {
      status.textContent = 'No public repositories found for this user.';
      empty.hidden = false;
      empty.textContent = 'This developer has no public repositories to display.';
      return;
    }

    status.textContent = 'Showing ' + latest.length + ' most recently updated public repositories.';
    latest.forEach(function (repo) {
      const item = document.createElement('li');
      item.className = 'repo-item';
      const heading = document.createElement('h3');
      const repoUrl = safeExternalUrl(repo.html_url);
      if (repoUrl) {
        const link = document.createElement('a');
        link.href = repoUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = repo.name || 'Untitled repository';
        heading.appendChild(link);
      } else {
        heading.textContent = repo.name || 'Untitled repository';
      }
      item.appendChild(heading);

      const description = document.createElement('p');
      description.className = 'repo-description';
      description.textContent = repo.description || 'No description provided.';
      item.appendChild(description);

      const meta = document.createElement('div');
      meta.className = 'repo-meta';
      meta.appendChild(makeMetaItem('Stars', String(Lib.totalStars([repo]))));
      meta.appendChild(makeMetaItem('Updated', Lib.formatDate(repo.pushed_at || repo.updated_at || repo.created_at)));
      item.appendChild(meta);
      list.appendChild(item);
    });
  }

  function setSingleLoading(loading) {
    $('search-button').disabled = loading;
    $('profile-loading').hidden = !loading;
    if (loading) {
      $('profile-card').hidden = true;
      $('profile-empty').hidden = true;
      $('profile-error').hidden = true;
      $('repos-section').hidden = true;
    }
  }

  async function handleSingleSearch(event) {
    event.preventDefault();
    const input = $('username-input');
    const validation = Lib.validateUsername(input.value);
    if (!validation.valid) {
      showFieldError('username-input', 'username-error', validation.error);
      setStatus(validation.error, 'error');
      input.focus();
      return;
    }

    clearFieldError('username-input', 'username-error');
    const requestId = ++state.singleRequest;
    setSingleLoading(true);
    setStatus('Loading @' + validation.username + ' from GitHub…', 'loading');

    try {
      const bundle = await fetchProfileAndRepos(validation.username);
      if (requestId !== state.singleRequest) return;
      renderProfile(bundle.profile);
      renderRepos(bundle.repos, bundle.reposError);
      setStatus(
        bundle.reposError
          ? 'Profile loaded for @' + bundle.username + ', but the repository request needs attention.'
          : 'Profile and repositories loaded for @' + bundle.username + '.',
        bundle.reposError ? 'error' : 'success'
      );
    } catch (error) {
      if (requestId !== state.singleRequest) return;
      renderProfileError(error);
    } finally {
      if (requestId === state.singleRequest) {
        $('profile-loading').hidden = true;
        $('search-button').disabled = false;
      }
    }
  }

  function makeBattleCard(result, username, role) {
    const card = document.createElement('article');
    card.className = 'battle-card' + (role ? ' ' + role : '');
    const label = document.createElement('span');
    label.className = 'card-label';
    label.textContent = role === 'winner' ? 'Winner' : role === 'loser' ? 'Loser' : role === 'tie' ? 'Tie' : 'Profile loaded';
    card.appendChild(label);

    if (result.error) {
      card.classList.add('error-card');
      label.textContent = 'Unavailable';
      const title = document.createElement('h3');
      title.textContent = '@' + username;
      card.appendChild(title);
      const message = document.createElement('p');
      message.textContent = errorSummary(result.error);
      card.appendChild(message);
      return card;
    }

    const profile = result.profile;
    const title = document.createElement('h3');
    title.textContent = profile.name || profile.login || username;
    card.appendChild(title);
    const handle = document.createElement('p');
    handle.textContent = '@' + (profile.login || username);
    card.appendChild(handle);

    const profileUrl = safeExternalUrl(profile.html_url);
    if (profileUrl) {
      const link = document.createElement('a');
      link.href = profileUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'View GitHub profile';
      card.appendChild(link);
    }

    const total = document.createElement('p');
    total.className = 'total-stars';
    total.textContent = String(Lib.totalStars(result.repos));
    card.appendChild(total);
    const totalLabel = document.createElement('p');
    totalLabel.textContent = 'total stars across ' + result.repos.length + ' fetched repositories';
    card.appendChild(totalLabel);
    return card;
  }

  function renderBattleResults(results, usernames) {
    const container = $('battle-results');
    clearElement(container);
    const hasErrors = results.some(function (result) { return Boolean(result.error); });
    const comparison = hasErrors ? null : Lib.compareStarTotals(results[0].repos, results[1].repos);

    results.forEach(function (result, index) {
      let role = '';
      if (comparison && !result.error) {
        if (comparison.winner === 'tie') role = 'tie';
        else role = comparison.winner === (index === 0 ? 'a' : 'b') ? 'winner' : 'loser';
      }
      container.appendChild(makeBattleCard(result, usernames[index], role));
    });

    if (hasErrors) {
      setBattleStatus('One or both GitHub requests failed. Review the cards above and try again.', 'error');
      return;
    }
    if (comparison.winner === 'tie') {
      setBattleStatus('Tie! Both developers have ' + comparison.aTotal + ' total stars.', 'success');
    } else {
      const winner = comparison.winner === 'a' ? usernames[0] : usernames[1];
      const winnerTotal = comparison.winner === 'a' ? comparison.aTotal : comparison.bTotal;
      const loserTotal = comparison.winner === 'a' ? comparison.bTotal : comparison.aTotal;
      setBattleStatus(winner + ' wins with ' + winnerTotal + ' stars versus ' + loserTotal + '.', 'success');
    }
  }

  async function handleBattleSearch(event) {
    event.preventDefault();
    const a = Lib.validateUsername($('username-a').value);
    const b = Lib.validateUsername($('username-b').value);
    showFieldError('username-a', 'username-a-error', a.valid ? '' : a.error);
    showFieldError('username-b', 'username-b-error', b.valid ? '' : b.error);
    $('battle-error').hidden = true;

    if (!a.valid || !b.valid) {
      const message = 'Enter a valid GitHub username in both fields.';
      $('battle-error').textContent = message;
      $('battle-error').hidden = false;
      setBattleStatus(message, 'error');
      return;
    }
    if (a.username.toLowerCase() === b.username.toLowerCase()) {
      const message = 'Choose two different GitHub usernames for Battle Mode.';
      $('battle-error').textContent = message;
      $('battle-error').hidden = false;
      setBattleStatus(message, 'error');
      return;
    }

    const requestId = ++state.battleRequest;
    $('battle-button').disabled = true;
    $('battle-loading').hidden = false;
    clearElement($('battle-results'));
    setBattleStatus('Requesting @' + a.username + ' and @' + b.username + ' concurrently…', 'loading');

    try {
      const requests = [a.username, b.username].map(function (username) {
        return fetchProfileAndRepos(username, { requireRepos: true }).catch(function (error) {
          return { error: error };
        });
      });
      const results = await Promise.all(requests);
      if (requestId !== state.battleRequest) return;
      renderBattleResults(results, [a.username, b.username]);
    } catch (error) {
      if (requestId !== state.battleRequest) return;
      clearElement($('battle-results'));
      setBattleStatus(errorSummary(error), 'error');
    } finally {
      if (requestId === state.battleRequest) {
        $('battle-loading').hidden = true;
        $('battle-button').disabled = false;
      }
    }
  }

  function bindEvents() {
    $('search-form').addEventListener('submit', handleSingleSearch);
    $('battle-form').addEventListener('submit', handleBattleSearch);
    $('battle-toggle').addEventListener('change', function (event) {
      $('battle-panel').hidden = !event.target.checked;
      if (event.target.checked) {
        setBattleStatus('Battle Mode is ready. Enter two GitHub usernames.', '');
        $('username-a').focus();
      }
    });
    ['username-input', 'username-a', 'username-b'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        if (id === 'username-input') clearFieldError('username-input', 'username-error');
        if (id === 'username-a') clearFieldError('username-a', 'username-a-error');
        if (id === 'username-b') clearFieldError('username-b', 'username-b-error');
      });
    });
  }

  function boot() {
    if (state.booted) return;
    const required = ['search-form', 'username-input', 'search-button', 'battle-toggle', 'battle-panel', 'battle-form', 'username-a', 'username-b', 'battle-button', 'app-status', 'profile-section', 'profile-loading', 'profile-error', 'profile-empty', 'profile-card', 'repos-section', 'repos-list', 'repos-status', 'repos-empty', 'battle-loading', 'battle-status', 'battle-results'];
    const missing = required.filter(function (id) { return !$(id); });
    if (missing.length) {
      console.error('Dev-Detective boot error: missing elements:', missing.join(', '));
      setStatus('Application failed to load: required interface elements are missing.', 'error');
      return;
    }
    state.booted = true;
    bindEvents();
  }

  window.DevDetectiveApp = {
    requestJson,
    fetchProfileAndRepos,
    reposUrlFor,
    portfolioUrl,
    boot
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
