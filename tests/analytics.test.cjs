const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../scripts/analytics.js'), 'utf8');
const websiteId = '94db1cb1-74f4-4a40-ad6c-962362670409';
function harness(options = {}) {
  const scripts = [];
  const calls = [];
  let optOut = options.optOut || null;
  const window = {
    location: {
      protocol: 'https:', hostname: 'elevendy-git.github.io', pathname: '/eleven-doc/',
      search: '?email=private@example.test', hash: '#phone=12345678', ...options.location,
    },
    navigator: options.navigator || {}, doNotTrack: options.doNotTrack,
    localStorage: {
      getItem(key) {
        assert.equal(key, 'umami.disabled', 'The adapter reads only Umami’s opt-out setting.');
        if (options.storageThrows) throw new Error('Storage unavailable');
        return optOut;
      },
    },
    umami: options.provider,
  };
  const id = Object.hasOwn(options, 'websiteId') ? options.websiteId : websiteId;
  const document = {
    currentScript: options.missingScript ? null : { getAttribute: name => name === 'data-website-id' ? id : null },
    documentElement: { lang: options.lang || 'zh-CN' },
    createElement(tag) {
      assert.equal(tag, 'script');
      return { attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } };
    },
    head: { append(script) { if (options.appendThrows) throw new Error('Blocked'); scripts.push(script); } },
  };
  const context = vm.createContext({ window, document });
  const run = () => vm.runInContext(source, context);
  run();
  return {
    window, scripts, calls, run,
    api: window.portfolioAnalytics,
    load(track = (...args) => { calls.push(args); }) { window.umami = { track }; scripts[0].onload(); },
    setOptOut(value) { optOut = value; },
  };
}

for (const options of [
  { websiteId: undefined }, { websiteId: null }, { websiteId: '' }, { missingScript: true },
  { websiteId: 'not-a-uuid' }, { websiteId: '00000000-0000-0000-0000-000000000000' },
  { websiteId: `${websiteId}<script>` },
  { location: { hostname: 'localhost' } }, { location: { hostname: '127.0.0.1' } },
  { location: { hostname: 'elevendy-git.github.io.example.test' } },
  { location: { protocol: 'http:' } },
  ...['/', '/en/', '/another-repo/', '/eleven-doc/preview/'].map(pathname => ({ location: { pathname } })),
  { navigator: { doNotTrack: '1' } }, { navigator: { doNotTrack: 'yes' } },
  { navigator: { msDoNotTrack: '1' } }, { doNotTrack: '1' },
  { navigator: { globalPrivacyControl: true } }, { optOut: '1' }, { storageThrows: true },
]) {
  const page = harness(options);
  assert.equal(page.scripts.length, 0, `Tracking must stay off for ${JSON.stringify(options)}.`);
  assert.doesNotThrow(() => {
    for (let index = 0; index < 50; index++) page.api.projectOpened('copilot-mac', 'tasks', 'task');
    page.api.chapterOpened('copilot-mac', 'deep-research', 'chat');
  });
  page.window.umami = { track: (...args) => page.calls.push(args) };
  page.run();
  page.api.chapterOpened('copilot-mac', 'tasks', 'task');
  assert.equal(page.calls.length, 0, 'Disabled initialization cannot buffer events for later delivery.');
  assert.equal(page.scripts.length, 0);
}

const page = harness();
assert.equal(page.scripts.length, 1);
const script = page.scripts[0];
assert.equal(script.src, 'https://cloud.umami.is/script.js');
assert.equal(script.async, true);
assert.equal(script.referrerPolicy, 'no-referrer');
assert.deepEqual({ ...script.attributes }, {
  'data-website-id': websiteId,
  'data-domains': 'elevendy-git.github.io',
  'data-auto-track': 'false',
  'data-exclude-search': 'true',
  'data-exclude-hash': 'true',
  'data-do-not-track': 'true',
  'data-fetch-credentials': 'omit',
  'data-performance': 'false',
  'data-errors': 'false',
});
const api = page.api;
page.api.projectOpened('copilot-mac', 'tasks', 'task');
page.api.chapterOpened('copilot-mac', 'deep-research', 'chat');
page.window.umami = { track: (...args) => page.calls.push(args) };
page.api.chapterOpened('bing-app', 'skin-rewards-homepage', 'global');
assert.equal(page.calls.length, 0, 'Even an existing umami object is not used before the loader load event.');
page.run();
assert.equal(page.window.portfolioAnalytics, api);
assert.equal(page.scripts.length, 1, 'Repeated initialization cannot inject a second tracker.');
script.onload();
assert.equal(page.calls.length, 4);
assert.deepEqual(page.calls[0], [], 'One manual pageview is sent before queued reader events.');
assert.equal(page.calls[1][0], 'project_open');
assert.deepEqual({ ...page.calls[1][1] }, { project_id: 'copilot-mac', section_id: 'tasks', locale: 'zh', group: 'task' });
assert.equal(page.calls[2][0], 'chapter_open');
assert.equal(page.calls[3][1].group, 'global');
script.onload();
page.run();
assert.equal(page.calls.length, 4, 'Duplicate load events or script evaluation cannot repeat the pageview or queue.');
page.api.chapterOpened('copilot-macos-ui-kit', 'future-new-section');
assert.deepEqual({ ...page.calls.at(-1)[1] }, { project_id: 'copilot-macos-ui-kit', section_id: 'future-new-section', locale: 'zh' }, 'Future valid section slugs do not require a separate analytics registry.');

const validCallCount = page.calls.length;
for (const args of [
  ['unknown-project', 'overview'], ['__proto__', 'overview'], [null, 'overview'],
  ['copilot-mac'], ['copilot-mac', null], ['copilot-mac', {}], ['copilot-mac', ''],
  ['copilot-mac', 'Overview'], ['copilot-mac', '../overview'], ['copilot-mac', 'has space'],
  ['copilot-mac', 'under_score'], ['copilot-mac', 'email@example.test'],
  ['copilot-mac', 'a'.repeat(65)], ['copilot-mac', 'two--hyphens'],
  ['copilot-mac', 'tasks', 'other-group'], ['copilot-mac', 'tasks', {}], ['copilot-mac', 'tasks', null],
]) {
  page.api.projectOpened(...args);
  page.api.chapterOpened(...args);
}
assert.equal(page.calls.length, validCallCount, 'Invalid IDs, groups and payload objects are not sent.');
for (const [, data] of page.calls.slice(1)) {
  assert.ok(Object.keys(data).every(key => ['project_id', 'section_id', 'locale', 'group'].includes(key)));
  assert.doesNotMatch(JSON.stringify(data), /private@example|12345678|\?|#/);
}
const english = harness({ location: { pathname: '/eleven-doc/en/' }, lang: 'en', websiteId: websiteId.toUpperCase() });
english.load();
english.api.projectOpened('competitor-research', 'overview');
assert.equal(english.calls[1][1].locale, 'en');
assert.equal(english.scripts[0].attributes['data-website-id'], websiteId);

const bounded = harness();
for (let index = 0; index < 100; index++) bounded.api.chapterOpened('bing-app', `chapter-${index}`, 'china');
bounded.load();
assert.equal(bounded.calls.length, 33, 'The startup queue is bounded to 32 events plus one pageview.');
assert.equal(bounded.calls[1][1].section_id, 'chapter-0');
assert.equal(bounded.calls.at(-1)[1].section_id, 'chapter-31');

const failed = harness();
failed.api.projectOpened('copilot-mac', 'tasks', 'task');
assert.doesNotThrow(() => failed.scripts[0].onerror());
failed.load();
failed.api.chapterOpened('copilot-mac', 'deep-research', 'chat');
assert.equal(failed.calls.length, 0, 'A failed script load clears startup events and stops collection.');
const missing = harness();
missing.api.projectOpened('copilot-mac', 'tasks');
missing.scripts[0].onload();
missing.load();
missing.api.chapterOpened('copilot-mac', 'tasks');
assert.equal(missing.calls.length, 0, 'A load event without the actual provider cannot send or retain events.');
const blocked = harness({ appendThrows: true });
assert.doesNotThrow(() => blocked.api.projectOpened('copilot-mac', 'tasks'));
const throwing = harness();
assert.doesNotThrow(() => throwing.load(() => { throw new Error('Provider failed'); }));
assert.doesNotThrow(() => throwing.api.projectOpened('copilot-mac', 'tasks'));
page.window.umami = undefined;
assert.doesNotThrow(() => page.api.projectOpened('copilot-mac', 'tasks'));

const optedOutDuringLoad = harness();
optedOutDuringLoad.api.projectOpened('copilot-mac', 'tasks');
optedOutDuringLoad.setOptOut('1');
optedOutDuringLoad.load();
assert.equal(optedOutDuringLoad.calls.length, 0);
const optedOutLater = harness();
optedOutLater.load();
optedOutLater.setOptOut('1');
optedOutLater.api.projectOpened('copilot-mac', 'tasks');
assert.equal(optedOutLater.calls.length, 1, 'A new opt-out prevents further events after the initial visit.');
const newGpc = harness();
newGpc.api.projectOpened('copilot-mac', 'tasks');
newGpc.window.navigator.globalPrivacyControl = true;
newGpc.load();
assert.equal(newGpc.calls.length, 0);

(async () => {
  const rejecting = harness();
  rejecting.load(() => Promise.reject(new Error('Network failed')));
  rejecting.api.projectOpened('copilot-mac', 'tasks');
  await new Promise(resolve => setImmediate(resolve));
  console.log('Passed: production/UUID/privacy gates, one loader and pageview, bounded load-gated queue, minimal event fields, valid future chapter slugs, provider failures/rejections, and load-error cleanup.');
})().catch(error => { console.error(error); process.exitCode = 1; });
