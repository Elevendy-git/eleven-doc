const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../scripts/project-dialog.js'), 'utf8');
function functionsBetween(first, next) {
  const start = source.indexOf(`  ${first}`);
  const end = source.indexOf(`  ${next}`, start + 1);
  assert.ok(start >= 0 && end > start, `The real ${first} implementation can be extracted.`);
  return source.slice(start, end);
}
const loadSource = functionsBetween('async function loadPortfolio(', 'function openPortfolio(');
const navigationSource = functionsBetween('function setActiveSection(', 'function createDialog(');
const renderSource = functionsBetween('function renderPortfolio(', 'async function loadPortfolio(');
const portfolio = {
  groups: [{ id: 'task', title: 'Task' }, { id: 'chat', title: 'Chat' }],
  sections: [
    { id: 'tasks', group: 'task', title: 'Tasks', type: 'text' },
    { id: 'template', group: 'chat', title: 'Template', type: 'text' },
    { id: 'settings', group: 'chat', title: 'Settings', type: 'text' },
  ],
};
const config = { id: 'copilot-mac', title: 'Copilot for Mac', singleGroup: true };
function expectedOpen(section) {
  return [
    ['project', config.id, section.id, section.group],
    ['chapter', config.id, section.id, section.group],
  ];
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function loader({ fetch = async () => portfolio, analytics = true, renderError = false } = {}) {
  const events = [];
  const renders = [];
  const retry = {};
  const attributes = {};
  const viewer = {
    innerHTML: '', scrollTo() {},
    setAttribute(name, value) { attributes[name] = value; },
    querySelector(selector) {
      assert.equal(selector, '.project-dialog-retry');
      return { addEventListener(type, handler) { retry[type] = handler; } };
    },
  };
  const window = {};
  if (analytics) {
    window.portfolioAnalytics = Object.fromEntries(['project', 'chapter'].map(type => [
      `${type}Opened`, (...args) => {
        assert.equal(viewer.innerHTML, 'rendered', 'Success events follow a completed render.');
        assert.equal(attributes['aria-busy'], 'false');
        events.push([type, ...args]);
      },
    ]));
  }
  const context = vm.createContext({
    window, viewer, project: config, loadingToken: 0, manifest: null,
    dialog: { open: true, querySelector: () => ({ hidden: false }) },
    directory: { replaceChildren() {} }, mobileDirectory: { replaceChildren() {} },
    stopPortfolioVideos() {}, destroyPortfolioComponents() {},
    ui: { loading: 'Loading', loadFailed: 'Failed', retry: 'Retry', viewFigma: 'Figma' },
    getManifest: fetch,
    renderPortfolio(data, project, initialId) {
      renders.push({ data, project, initialId });
      if (renderError) throw new Error('render failed');
      const actual = data.sections.find(section => section.id === initialId) || data.sections[0];
      context.manifest = data;
      viewer.innerHTML = 'rendered';
      viewer.setAttribute('aria-busy', 'false');
      return actual;
    },
  });
  vm.runInContext(loadSource, context);
  return { context, events, renders, retry, viewer, attributes };
}

// Small DOM surface for the real reader functions; no analytics provider is
// reimplemented here. Calls below are the reader's integration contract.
class Node {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.hidden = false;
    this.classList = { add() {}, toggle() {} };
  }
  append(...children) {
    children.forEach(child => { child.parent = this; });
    this.children.push(...children);
  }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name]; }
  removeAttribute(name) { delete this.attributes[name]; }
  querySelectorAll(selector) {
    const matches = child => selector.startsWith('#') ? child.id === selector.slice(1)
      : selector === '[data-project-section]' ? child.dataset.projectSection !== undefined
      : selector === 'video' ? child.tagName === 'video'
      : child.className?.split(' ').includes(selector.slice(1));
    return this.children.flatMap(child => [...(matches(child) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  get offsetTop() { return 48 + this.parent.children.filter(child => !child.hidden).indexOf(this) * 1000; }
  get scrollHeight() { return this.querySelectorAll('.project-portfolio-section').filter(section => !section.hidden).length * 1000 + 96; }
}
function reader(analytics = true) {
  const viewer = new Node('viewer');
  const directory = new Node('nav');
  const mobileDirectory = new Node('select');
  const scrolls = [];
  const events = [];
  viewer.scrollTop = 0;
  viewer.clientHeight = 800;
  viewer.scrollTo = options => { scrolls.push(options); viewer.scrollTop = options.top; };
  const window = {};
  if (analytics) window.portfolioAnalytics = {
    projectOpened: (...args) => events.push(['project', ...args]),
    chapterOpened: (...args) => {
      assert.equal(mobileDirectory.value, args[1], 'The destination is active before its event.');
      assert.ok(scrolls.length, 'Scrolling is requested before its event.');
      events.push(['chapter', ...args]);
    },
  };
  const context = vm.createContext({
    window, project: config, manifest: null, viewer, directory, mobileDirectory,
    videoRows: new Map(), featureVideoControls: new Map(),
    document: { createElement: tag => new Node(tag) },
    dialog: { querySelector: () => ({ hidden: true }) }, configureDialog() {},
    sectionTitle: (project, section) => section.title,
    createPortfolioText: () => new Node('copy'), observePortfolioVideos() {},
    matchMedia: () => ({ matches: false }),
  });
  vm.runInContext(navigationSource + renderSource, context);
  return { context, viewer, directory, mobileDirectory, scrolls, events };
}

async function main() {
  for (const [initialId, section] of [
    [undefined, portfolio.sections[0]],
    ['settings', portfolio.sections[2]],
    ['obsolete-chapter', portfolio.sections[0]],
  ]) {
    const loaded = loader();
    await loaded.context.loadPortfolio(initialId);
    assert.deepEqual(loaded.events, expectedOpen(section), 'A successful open records its actual initial chapter once.');
    assert.equal(loaded.renders.length, 1);

    const rendered = reader();
    assert.equal(rendered.context.renderPortfolio(portfolio, config, initialId), section, 'The real renderer returns the displayed chapter, including fallback.');
    assert.deepEqual(rendered.events, [], 'Rendering itself does not duplicate open events.');
  }

  const ungrouped = { sections: [{ id: 'overview' }] };
  const plain = loader({ fetch: async () => ungrouped });
  await plain.context.loadPortfolio();
  assert.deepEqual(plain.events, expectedOpen(ungrouped.sections[0]), 'Projects without groups can also report their initial chapter.');

  for (const options of [
    { fetch: async () => { throw new Error('network failed'); } },
    { renderError: true },
  ]) {
    const failed = loader(options);
    await failed.context.loadPortfolio('settings');
    assert.deepEqual(failed.events, [], 'Failed fetching or rendering cannot count as a successful open.');
    assert.match(failed.viewer.innerHTML, /project-dialog-retry/);
    assert.equal(failed.attributes['aria-busy'], 'false');
  }

  for (const state of ['closed', 'other-project']) {
    for (const outcome of ['resolve', 'reject']) {
      const request = deferred();
      const ignored = loader({ fetch: () => request.promise });
      const loading = ignored.context.loadPortfolio();
      if (state === 'closed') ignored.context.dialog.open = false;
      else ignored.context.project = { id: 'bing-app' };
      ignored.viewer.innerHTML = 'new current content';
      request[outcome](outcome === 'resolve' ? portfolio : new Error('late failure'));
      await loading;
      assert.deepEqual(ignored.events, [], `${state}: a late ${outcome} cannot count as an open.`);
      assert.equal(ignored.renders.length, 0);
      assert.equal(ignored.viewer.innerHTML, 'new current content', 'Late results cannot replace current content or show a retry error.');
    }
  }

  for (const outcome of ['resolve', 'reject']) {
    const oldRequest = deferred();
    const currentRequest = deferred();
    const requests = [oldRequest, currentRequest];
    const overlapping = loader({ fetch: () => requests.shift().promise });
    const oldLoading = overlapping.context.loadPortfolio('tasks');
    const currentLoading = overlapping.context.loadPortfolio('settings');
    currentRequest.resolve(portfolio);
    await currentLoading;
    oldRequest[outcome](outcome === 'resolve' ? portfolio : new Error('stale failure'));
    await oldLoading;
    assert.deepEqual(overlapping.events, expectedOpen(portfolio.sections[2]), 'Only the current loading token can emit success events.');
    assert.equal(overlapping.renders.length, 1);
    assert.equal(overlapping.viewer.innerHTML, 'rendered');
  }

  let attempts = 0;
  const retrying = loader({ fetch: async () => {
    if (++attempts === 1) throw new Error('temporary failure');
    return portfolio;
  } });
  await retrying.context.loadPortfolio('settings');
  assert.deepEqual(retrying.events, []);
  await retrying.retry.click();
  assert.equal(attempts, 2);
  assert.deepEqual(retrying.events, expectedOpen(portfolio.sections[2]), 'A retry preserves the deep link and counts its eventual success once.');

  const navigation = reader();
  navigation.context.renderPortfolio(portfolio, config);
  navigation.context.setActiveSection('settings');
  navigation.viewer.scrollTop = 1050;
  navigation.context.updateActiveFromScroll();
  assert.equal(navigation.mobileDirectory.value, 'settings');
  assert.deepEqual(navigation.events, [], 'Selection updates and passive scroll tracking are not chapter visits.');
  navigation.context.goToSection('template');
  assert.deepEqual(navigation.events, [['chapter', config.id, 'template', 'chat']]);
  assert.equal(navigation.scrolls.at(-1).top, 0);
  navigation.context.goToSection('settings');
  assert.equal(navigation.events.length, 2, 'Each explicit chapter navigation emits one chapter event.');
  assert.deepEqual(navigation.events[1], ['chapter', config.id, 'settings', 'chat']);
  assert.equal(navigation.scrolls.at(-1).top, 1048);
  const scrollCount = navigation.scrolls.length;
  navigation.context.goToSection('missing');
  assert.equal(navigation.events.length, 2);
  assert.equal(navigation.scrolls.length, scrollCount, 'Unknown chapters do not navigate or count.');
  navigation.viewer.querySelector('#project-section-tasks').id = 'removed-target';
  navigation.context.goToSection('tasks');
  assert.equal(navigation.events.length, 2, 'A chapter whose target is unavailable does not count.');

  for (const kind of ['missing', 'throws-project', 'throws-chapter']) {
    const resilient = loader({ analytics: kind !== 'missing' });
    if (kind !== 'missing') {
      const method = kind === 'throws-project' ? 'projectOpened' : 'chapterOpened';
      resilient.context.window.portfolioAnalytics[method] = () => { throw new Error('provider failed'); };
    }
    await resilient.context.loadPortfolio('settings');
    assert.equal(resilient.viewer.innerHTML, 'rendered', `${kind}: analytics cannot turn a usable project into an error page.`);
    assert.equal(resilient.attributes['aria-busy'], 'false');
    assert.equal(resilient.retry.click, undefined);
    const expected = kind === 'throws-project' ? [expectedOpen(portfolio.sections[2])[1]]
      : kind === 'throws-chapter' ? [expectedOpen(portfolio.sections[2])[0]] : [];
    assert.deepEqual(resilient.events, expected, 'The two initial events are isolated from one another.');
  }

  for (const kind of ['missing', 'throws']) {
    const resilient = reader(kind !== 'missing');
    resilient.context.renderPortfolio(portfolio, config);
    if (kind === 'throws') resilient.context.window.portfolioAnalytics.chapterOpened = () => { throw new Error('provider failed'); };
    assert.doesNotThrow(() => resilient.context.goToSection('settings'));
    assert.equal(resilient.mobileDirectory.value, 'settings');
    assert.equal(resilient.scrolls.at(-1).top, 1048, 'Chapter navigation completes even when analytics is unavailable.');
  }

  console.log('Analytics reader integration tests passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
