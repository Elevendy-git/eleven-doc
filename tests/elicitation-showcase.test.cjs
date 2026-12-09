const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { getEventListeners } = require('node:events');

// Small DOM fixture for state and lifecycle checks. Visual layout is checked
// in the browser so this test does not encode CSS or screenshots.
const document = {};
class Element extends EventTarget {
  constructor(tagName) {
    super();
    this.tagName = tagName;
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.attributes = new Map();
    this.className = '';
    this.style = { setProperty() {} };
    this.hidden = false;
    this.listenerTypes = new Set();
    this.classList = {
      contains: value => this.className.split(/\s+/).includes(value),
      add: value => { if (!this.classList.contains(value)) this.className += ` ${value}`; },
    };
  }
  addEventListener(type, handler, options) {
    this.listenerTypes.add(type);
    super.addEventListener(type, handler, options);
  }
  append(...elements) { elements.forEach(element => { element.parentElement = this; this.children.push(element); }); }
  replaceChildren(...elements) {
    this.children.forEach(element => { element.parentElement = null; });
    this.children = [];
    this.append(...elements);
  }
  get firstElementChild() { return this.children[0] || null; }
  set textContent(value) { this._text = String(value); this.replaceChildren(); }
  get textContent() { return (this._text || '') + this.children.map(element => element.textContent).join(''); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
}
document.createElement = tagName => new Element(tagName);
const window = {};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../scripts/elicitation-showcase.js'), 'utf8'), {
  window, document, AbortController,
});

function all(root, predicate) {
  return [root, ...root.children.flatMap(element => all(element, () => true))].filter(predicate);
}
const hasClass = name => element => element.classList.contains(name);
function one(root, predicate) {
  const found = all(root, predicate);
  assert.equal(found.length, 1, 'Expected one fixture element');
  return found[0];
}
function fire(element, type, target = element) {
  const event = new Event(type, { cancelable: true });
  Object.defineProperty(event, 'target', { value: target });
  element.dispatchEvent(event);
  // EventTarget has no native button behavior; a real submit button's click
  // submits its containing form unless the click's default was prevented.
  if (type === 'click' && element.tagName === 'button' && element.type === 'submit' && !event.defaultPrevented) {
    let form = element.parentElement;
    while (form && form.tagName !== 'form') form = form.parentElement;
    if (form) fire(form, 'submit');
  }
}
function visible(element) {
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.hidden || ancestor.style.display === 'none' || ancestor.attributes.get('aria-hidden') === 'true') return false;
  }
  return true;
}
function shown(root, className) { return all(root, hasClass(className)).filter(visible); }
function snapshot(element) {
  return {
    tagName: element.tagName,
    className: element.className,
    text: element._text || '',
    dataset: { ...element.dataset },
    attributes: [...element.attributes],
    hidden: element.hidden,
    type: element.type,
    name: element.name,
    disabled: element.disabled,
    checked: element.checked,
    value: element.value,
    children: element.children.map(snapshot),
  };
}
const modes = [
  'single-select', 'multi-select', 'connectors', 'connectors-allowed',
  'folder-access', 'web-signed-out', 'web-signed-in', 'schedule',
  'permissions', 'take-control',
];
function fixture(options) {
  const instance = window.createElicitationShowcase(options);
  const root = instance.element;
  const preview = one(root, hasClass('elicitation-preview-content'));
  const select = one(root, hasClass('elicitation-mode-select'));
  const reset = one(root, hasClass('elicitation-reset'));
  const showInput = one(root, element => element.tagName === 'input' && element.name === 'showInput');
  return {
    ...instance, root, preview, select, reset, showInput,
    card: () => one(preview, hasClass('copilot-elicitation')),
    question: () => one(preview, hasClass('copilot-elicitation')).dataset.questionIndex,
    choices: () => all(preview, hasClass('elicitation-choice-input')),
    choice: value => one(preview, element => hasClass('elicitation-choice-input')(element) && element.value === value),
    note: () => one(preview, hasClass('elicitation-note')),
    control: name => one(preview, element => element.name === name),
    action: name => {
      const internal = element => hasClass('elicitation-action')(element) && element.dataset.action === name;
      return all(preview, internal).length ? one(preview, internal) : one(preview, hasClass(`elicitation-${name}`));
    },
    click(name) { fire(this.action(name), 'click'); },
    choose(value, checked = true) {
      const input = this.choice(value);
      if (input.type === 'radio') this.choices().forEach(choice => { choice.checked = choice === input; });
      else input.checked = checked;
      fire(input, 'change');
    },
    setSelection(values) {
      if (this.choices()[0].type === 'radio') this.choose(values[0]);
      else for (const value of this.choices().map(input => input.value)) {
        if (this.choice(value).checked !== values.includes(value)) this.choose(value, values.includes(value));
      }
    },
    writeNote(value) { const note = this.note(); note.value = value; fire(note, 'input'); },
    changeMode(value) { select.value = value; fire(select, 'change'); },
    changeShowInput(checked) { showInput.checked = checked; fire(showInput, 'change'); },
    changeDropdown(name, value) { const input = this.control(name); input.value = value; fire(input, 'change'); },
    check(name, checked) { const input = this.control(name); input.checked = checked; fire(input, 'change'); },
  };
}
const selectedValues = page => page.choices().filter(input => input.checked).map(input => input.value);
function assertAnswer(page, question, choices, note) {
  assert.equal(page.question(), String(question));
  assert.deepEqual(selectedValues(page), choices);
  assert.equal(page.note().value, note);
}
function assertNoListeners(elements) {
  for (const element of new Set(elements)) for (const type of element.listenerTypes) {
    assert.equal(getEventListeners(element, type).length, 0, `${element.tagName}.${element.className} retains a ${type} listener`);
  }
}
function structuralContent(element) {
  if (hasClass('elicitation-question')(element)) return null;
  return {
    tag: element.tagName,
    type: element.type,
    name: ['permissions', 'time', 'repeat', 'facebook', 'instagram', 'onedrive', 'remember'].includes(element.name) ? element.name : undefined,
    action: element.dataset.action,
    text: element._text || '',
    children: element.children.map(structuralContent).filter(Boolean),
  };
}
function expectResult(page, kind) {
  const result = page.action('result');
  assert.equal(visible(result), true);
  assert.equal(result.dataset.result, kind);
  assert.equal(shown(page.preview, 'elicitation-restart').length, 1);
  return result;
}
function assertActions(page, expected) {
  assert.deepEqual(all(page.preview, hasClass('elicitation-action')).map(element => element.dataset.action).sort(), [...expected].sort());
}
function assertMode(page, mode) {
  assert.equal(page.select.value, mode);
  assert.equal(page.card().dataset.mode, mode);
}
const presetInput = mode => mode === 'single-select' || mode === 'multi-select';
function assertInput(page, checked) {
  assert.equal(page.showInput.checked, checked);
  assert.equal(shown(page.preview, 'elicitation-input-bar').length, checked ? 1 : 0);
}

const page = fixture();
assert.equal(page.root.classList.contains('elicitation-showcase'), true);
assert.equal(page.select.tagName, 'select');
assert.deepEqual(page.select.children.map(option => option.value), modes);
assert.equal(page.select.value, 'single-select');
assert.equal(page.showInput.checked, true);
assert.equal(page.reset.textContent, '重置');
assert.match(page.root.textContent, /组件属性/);
assert.match(page.select.attributes.get('aria-label'), /模式/);
const externalCheckboxes = all(page.root, element => element.tagName === 'input' && element.type === 'checkbox'
  && !all(page.preview, () => true).includes(element));
assert.deepEqual(externalCheckboxes.map(input => input.name), ['showInput']);
assertAnswer(page, 1, ['0'], '');

// Ten retained source modes remain static, without optional input bars or
// native/focusable controls. Live edits must never replace these samples.
const gallery = one(page.root, hasClass('elicitation-variant-gallery'));
const variants = all(gallery, element => Object.hasOwn(element.dataset, 'elicitationVariant'));
assert.equal(variants.length, 10);
assert.deepEqual(variants.map(element => element.dataset.elicitationVariant), modes);
assert.equal(all(gallery, element => ['button', 'a', 'input', 'select', 'textarea'].includes(element.tagName)
  || (element.tabIndex !== undefined && element.tabIndex >= 0)
  || element.attributes.has('tabindex') || element.attributes.get('role') === 'button').length, 0);
assert.equal(all(gallery, hasClass('elicitation-input-bar')).length, 0);
const galleryChildren = [...gallery.children];
const gallerySnapshot = snapshot(gallery);
const initialContents = new Map();
const retiredElements = [];
for (const mode of modes) {
  const retired = all(page.preview, () => true).slice(1);
  page.changeMode(mode);
  assertNoListeners(retired);
  retiredElements.push(...retired);
  assert.equal(page.card().dataset.mode, mode);
  assert.equal(page.select.value, mode);
  assertInput(page, presetInput(mode));
  assert.equal(shown(page.preview, 'elicitation-continue').length, presetInput(mode) ? 1 : 0,
    `${mode} uses its own input preset without a second default Continue`);
  initialContents.set(mode, structuralContent(page.card()));
}
assert.equal(new Set([...initialContents.values()].map(value => JSON.stringify(value))).size, 10,
  'Each content mode must have distinct content and controls beyond its title or data.mode');

// Native dropdowns and service/remember switches retain edits when the input
// property rerenders a card, then return to defaults after leaving its mode.
const dropdownNames = new Set();
const switchNames = new Set();
let rememberCount = 0;
for (const [modeIndex, mode] of modes.entries()) {
  page.changeMode(mode);
  const initialToggleStates = new Map(all(page.preview, element => hasClass('elicitation-service-switch')(element)
    || hasClass('elicitation-remember')(element)).map(input => [input.name, input.checked]));
  const dropdownDefaults = new Map();
  const editedDropdowns = new Map();
  for (const dropdown of all(page.preview, hasClass('elicitation-dropdown'))) {
    assert.equal(dropdown.tagName, 'select');
    assert.ok(['permissions', 'time', 'repeat', 'facebook', 'instagram'].includes(dropdown.name));
    dropdownNames.add(dropdown.name);
    dropdownDefaults.set(dropdown.name, dropdown.value);
    const alternative = all(dropdown, element => element.tagName === 'option')
      .find(option => option.value !== dropdown.value && !option.disabled);
    assert.ok(alternative, `${mode}/${dropdown.name} needs a selectable alternative`);
    page.changeDropdown(dropdown.name, alternative.value);
    assert.equal(page.control(dropdown.name).value, alternative.value);
    editedDropdowns.set(dropdown.name, alternative.value);
  }
  const toggleDefaults = new Map();
  const editedToggles = new Map();
  for (const input of all(page.preview, element => hasClass('elicitation-service-switch')(element)
    || hasClass('elicitation-remember')(element))) {
    assert.equal(input.tagName, 'input');
    assert.equal(input.type, 'checkbox');
    if (hasClass('elicitation-service-switch')(input)) {
      assert.equal(input.name, 'onedrive');
      switchNames.add(input.name);
    } else { assert.equal(input.name, 'remember'); rememberCount++; }
    toggleDefaults.set(input.name, initialToggleStates.get(input.name));
    const checked = !input.checked;
    page.check(input.name, checked);
    assert.equal(page.control(input.name).checked, checked);
    editedToggles.set(input.name, checked);
  }
  page.changeShowInput(false);
  page.changeShowInput(true);
  for (const [name, value] of editedDropdowns) assert.equal(page.control(name).value, value, `${mode}/${name} retains its value`);
  for (const [name, checked] of editedToggles) assert.equal(page.control(name).checked, checked, `${mode}/${name} retains its state`);
  const editedElements = all(page.preview, () => true).slice(1);
  page.changeMode(modes[(modeIndex + 1) % modes.length]);
  assertNoListeners(editedElements);
  retiredElements.push(...editedElements);
  page.changeMode(mode);
  for (const [name, value] of dropdownDefaults) assert.equal(page.control(name).value, value, `${mode}/${name} resets after switching modes`);
  for (const [name, checked] of toggleDefaults) {
    if (checked === undefined) assert.equal(all(page.preview, element => element.name === name).length, 0, `${mode}/${name} returns to its initially absent state`);
    else assert.equal(page.control(name).checked, checked, `${mode}/${name} resets after switching modes`);
  }
}
assert.deepEqual([...dropdownNames].sort(), ['facebook', 'instagram', 'permissions', 'repeat', 'time']);
assert.deepEqual([...switchNames], ['onedrive']);
assert.ok(rememberCount > 0);

// Connector actions update their service and footer states. A user can turn
// Input on without later state changes, internal Reset, or restart losing it.
page.changeMode('connectors');
assertInput(page, false);
page.changeShowInput(true);
assert.equal(page.control('onedrive').checked, false);
assert.equal(page.action('connect-google').textContent, 'Connect');
assertActions(page, ['connect-google', 'allow-all', 'cancel']);
page.click('connect-google');
assertMode(page, 'connectors-allowed');
assertInput(page, true);
assert.equal(page.action('connect-google').textContent, 'Connected');
assertActions(page, ['connect-google', 'reset', 'continue']);
page.click('connect-google');
assertMode(page, 'connectors');
assertInput(page, true);
assert.equal(page.action('connect-google').textContent, 'Connect');
assertActions(page, ['connect-google', 'allow-all', 'cancel']);
page.click('allow-all');
assertMode(page, 'connectors-allowed');
assertInput(page, true);
assert.equal(page.control('onedrive').checked, true);
assert.equal(page.action('connect-google').textContent, 'Connected');
assertActions(page, ['connect-google', 'reset', 'continue']);
assert.equal(visible(page.action('continue')), true);
page.check('onedrive', false);
assertMode(page, 'connectors-allowed');
assert.equal(page.action('connect-google').textContent, 'Connected');
page.click('connect-google');
assertMode(page, 'connectors');
assert.equal(page.control('onedrive').checked, false);
page.click('allow-all');
page.click('reset');
assertMode(page, 'connectors');
assertInput(page, true);
assert.equal(page.control('onedrive').checked, false);
assert.equal(page.action('connect-google').textContent, 'Connect');
page.check('onedrive', true);
assertMode(page, 'connectors-allowed');
assertActions(page, ['connect-google', 'reset', 'continue']);
page.check('onedrive', false);
assertMode(page, 'connectors');
assertActions(page, ['connect-google', 'allow-all', 'cancel']);
page.click('cancel');
expectResult(page, 'dismissed');
page.click('restart');
assert.equal(page.select.value, 'connectors');
assertInput(page, true);
assert.equal(page.control('onedrive').checked, false);
page.changeMode('connectors-allowed');
assertInput(page, false);
assert.equal(page.control('onedrive').checked, true);
assertActions(page, ['connect-google', 'reset', 'continue']);
page.click('reset');
assertMode(page, 'connectors');
assert.equal(page.control('onedrive').checked, false);
assert.equal(page.action('connect-google').textContent, 'Connect');
assert.equal(page.showInput.checked, false);
page.changeMode('connectors-allowed');
page.click('continue');
expectResult(page, 'completed');

// Folder permission, account sign-in, schedule, and email permissions use
// their own controls and keep internal footer actions when Input is hidden.
page.changeMode('folder-access');
assertActions(page, ['cancel', 'allow']);
page.click('allow');
expectResult(page, 'completed');
page.click('restart');
page.click('cancel');
expectResult(page, 'dismissed');
page.changeMode('web-signed-out');
assertInput(page, false);
assert.equal(page.control('facebook').value, 'Sign in');
assert.equal(page.control('instagram').value, 'Sign in');
assertActions(page, ['cancel']);
page.changeShowInput(true);
page.changeDropdown('facebook', 'elvia@outlook.com');
assertMode(page, 'web-signed-in');
assertInput(page, true);
assertActions(page, ['reset', 'continue']);
assert.equal(page.control('remember').checked, false);
page.check('remember', true);
page.changeDropdown('instagram', 'elvia@outlook.com');
assertMode(page, 'web-signed-in');
assert.equal(page.control('facebook').value, 'elvia@outlook.com');
assert.equal(page.control('remember').checked, true);
page.changeDropdown('facebook', 'Sign in');
assertMode(page, 'web-signed-in');
assert.equal(page.control('instagram').value, 'elvia@outlook.com');
page.changeDropdown('instagram', 'Sign in');
assertMode(page, 'web-signed-out');
assertInput(page, true);
assertActions(page, ['cancel']);
page.changeDropdown('facebook', 'elvia@outlook.com');
page.click('reset');
assertMode(page, 'web-signed-out');
assertInput(page, true);
assert.equal(page.control('facebook').value, 'Sign in');
assert.equal(page.control('instagram').value, 'Sign in');
assert.equal(all(page.preview, hasClass('elicitation-remember')).length, 0);
assertActions(page, ['cancel']);
page.click('cancel');
expectResult(page, 'dismissed');
page.click('restart');
assertMode(page, 'web-signed-out');
assertInput(page, true);
page.changeMode('web-signed-in');
assertInput(page, false);
assert.equal(page.control('facebook').value, 'elvia@outlook.com');
assert.equal(page.control('instagram').value, 'Sign in');
assertActions(page, ['reset', 'continue']);
page.click('reset');
assertMode(page, 'web-signed-out');
assert.equal(page.control('facebook').value, 'Sign in');
assert.equal(page.control('instagram').value, 'Sign in');
assert.equal(page.showInput.checked, false);
page.changeMode('web-signed-in');
page.click('continue');
expectResult(page, 'completed');
page.changeMode('schedule');
assertInput(page, false);
assert.equal(page.control('permissions').value, 'Always allow');
assert.equal(page.control('time').value, '9:00am');
assert.equal(page.control('repeat').value, 'Weekly');
assertActions(page, ['cancel', 'continue']);
page.changeShowInput(true);
page.writeNote('Schedule this after the team review');
page.changeDropdown('time', '12:00pm');
assertInput(page, true);
assert.equal(page.note().value, 'Schedule this after the team review');
assert.equal(page.control('time').value, '12:00pm');
assert.equal(visible(page.action('continue')), true);
page.click('continue');
expectResult(page, 'completed');
page.changeMode('permissions');
assert.deepEqual(page.choices().map(input => input.value), ['0', '1', '2', '3']);
assert.equal(page.choices().every(input => input.type === 'radio'), true);
assert.deepEqual(selectedValues(page), ['0']);
page.choose('3');
assert.deepEqual(selectedValues(page), ['3']);
page.changeShowInput(true);
page.writeNote('Additional email-handling context');
assertAnswer(page, 1, ['3'], 'Additional email-handling context');
page.changeShowInput(false);
assert.deepEqual(selectedValues(page), ['3']);
assertActions(page, ['cancel', 'continue']);
assert.equal(visible(page.action('continue')), true);
page.click('continue');
expectResult(page, 'completed');

// Take control is a local demonstration with its own remember setting and
// result. Restart restores that mode while retaining the external property.
page.changeMode('take-control');
assertActions(page, ['cancel', 'take-control']);
assert.equal(page.control('remember').checked, true);
page.check('remember', false);
assert.equal(page.control('remember').checked, false);
page.click('take-control');
expectResult(page, 'controlled');
page.click('restart');
assert.equal(page.select.value, 'take-control');
assert.equal(page.showInput.checked, false);
assert.equal(page.control('remember').checked, true);
page.click('cancel');
expectResult(page, 'dismissed');
page.changeShowInput(true);

// Single- and multi-select questions maintain separate answers and notes
// through all four questions. Notes never alter the explicit selection.
const questionFlows = {
  'single-select': [
    { choices: ['1'], note: 'Additional details for option two' },
    { choices: ['2'], note: 'Additional details for option three' },
    { choices: ['other'], note: 'An explicit Other answer' },
    { choices: ['0'], note: 'A final additional detail' },
  ],
  'multi-select': [
    { choices: ['0', '2'], note: 'Keep both selected options' },
    { choices: ['1', 'other'], note: 'A selected option and Other' },
    { choices: ['0', '1', '2', 'other'], note: 'All choices' },
    { choices: ['2'], note: 'One selected checkbox' },
  ],
};
for (const [mode, answers] of Object.entries(questionFlows)) {
  page.changeMode(mode);
  const defaults = mode === 'single-select' ? ['0'] : ['0', '1'];
  const type = mode === 'single-select' ? 'radio' : 'checkbox';
  assert.deepEqual(page.choices().map(input => input.value), ['0', '1', '2', 'other']);
  assert.equal(page.choices().every(input => input.type === type), true);
  assertAnswer(page, 1, defaults, '');
  answers.forEach((answer, index) => {
    if (index) { page.click('continue'); assertAnswer(page, index + 1, defaults, ''); }
    page.setSelection(answer.choices);
    page.writeNote(answer.note);
    assertAnswer(page, index + 1, answer.choices, answer.note);
  });
  for (let index = 2; index >= 0; index--) {
    page.click('back');
    assertAnswer(page, index + 1, answers[index].choices, answers[index].note);
  }
  for (let index = 1; index < answers.length; index++) {
    page.click('continue');
    assertAnswer(page, index + 1, answers[index].choices, answers[index].note);
  }
  page.click('continue');
  expectResult(page, 'completed');
  page.click('restart');
  assert.equal(page.select.value, mode);
  assertAnswer(page, 1, defaults, '');
}

// The sole external property preserves live answers and native actions.
// Manually selecting a mode applies its preset; subsequent toggles affect
// only its optional input area, without changing its native content/state.
page.changeMode('single-select');
page.choose('1');
page.writeNote('Independent supplementary context');
page.click('continue');
page.click('back');
assertAnswer(page, 1, ['1'], 'Independent supplementary context');
page.changeShowInput(false);
assert.equal(shown(page.preview, 'elicitation-input-bar').length, 0);
assert.equal(shown(page.preview, 'elicitation-note').length, 0);
assert.deepEqual(selectedValues(page), ['1']);
page.changeShowInput(true);
assertAnswer(page, 1, ['1'], 'Independent supplementary context');
for (const mode of modes) {
  page.changeMode(mode);
  assertInput(page, presetInput(mode));
  const content = one(page.card(), hasClass('elicitation-content'));
  const contentState = snapshot(content);
  page.changeShowInput(!presetInput(mode));
  assertInput(page, !presetInput(mode));
  assert.deepEqual(snapshot(one(page.card(), hasClass('elicitation-content'))), contentState);
  for (const control of all(page.preview, element => hasClass('elicitation-action')(element) && element.dataset.action === 'continue')) {
    assert.equal(visible(control), true, `${mode} keeps its internal Continue visible`);
  }
  page.changeShowInput(false);
  assertInput(page, false);
  for (const control of all(page.preview, element => hasClass('elicitation-action')(element) && element.dataset.action === 'continue')) {
    assert.equal(visible(control), true, `${mode} keeps its internal Continue visible with Input off`);
  }
}
page.changeMode('single-select');
page.changeShowInput(true);
assertAnswer(page, 1, ['0'], '');

// A fresh mode selection resets its state rather than restoring past edits.
page.choose('other');
page.writeNote('A discarded mode-specific note');
page.click('continue');
page.changeMode('multi-select');
page.choose('2');
page.changeMode('single-select');
assertAnswer(page, 1, ['0'], '');
page.changeMode('multi-select');
assertAnswer(page, 1, ['0', '1'], '');

// Reset restores single-select, the input property, and fresh question state.
page.changeShowInput(false);
fire(page.reset, 'click');
assert.equal(page.select.value, 'single-select');
assert.equal(page.showInput.checked, true);
assertAnswer(page, 1, ['0'], '');
page.click('close');
expectResult(page, 'dismissed');
assert.equal(page.preview.hidden, false);
page.click('restart');
assertAnswer(page, 1, ['0'], '');
assert.deepEqual(gallery.children, galleryChildren);
assert.deepEqual(snapshot(gallery), gallerySnapshot);

// Localization changes the showcase chrome; original English component copy
// and the initial state for each content mode remain the same.
const english = fixture({ isEnglish: true });
assert.equal(english.reset.textContent, 'Reset');
assert.match(english.root.textContent, /Properties/);
assert.match(english.select.attributes.get('aria-label'), /Content Mode/i);
for (const mode of modes) {
  english.changeMode(mode);
  assert.deepEqual(structuralContent(english.card()), initialContents.get(mode));
}
const englishElements = all(english.root, () => true);
english.destroy();
assertNoListeners(englishElements);

// Rerendering retires old controls. Destroy must abort every current and old
// event handler, including global properties and result/restart controls.
page.changeMode('single-select');
page.click('continue');
const currentCard = page.card();
const currentElements = all(page.root, () => true);
const beforeDestroy = snapshot(page.preview);
page.destroy();
page.destroy();
assertNoListeners([...retiredElements, ...currentElements]);
for (const element of retiredElements) for (const type of element.listenerTypes) fire(element, type);
for (const element of currentElements) for (const type of element.listenerTypes) fire(element, type);
page.changeMode('take-control');
page.changeShowInput(false);
fire(page.reset, 'click');
assert.equal(page.card(), currentCard);
assert.deepEqual(snapshot(page.preview), beforeDestroy);

for (const kind of ['completed', 'dismissed', 'controlled']) {
  const resultPage = fixture();
  if (kind === 'completed') for (let question = 1; question <= 4; question++) resultPage.click('continue');
  else if (kind === 'controlled') { resultPage.changeMode('take-control'); resultPage.click('take-control'); }
  else resultPage.click('close');
  const result = expectResult(resultPage, kind);
  const restart = resultPage.action('restart');
  const elements = all(resultPage.root, () => true);
  resultPage.destroy();
  assertNoListeners(elements);
  fire(restart, 'click');
  assert.equal(resultPage.action('result'), result);
}

console.log('Passed: 10 distinct modes, single/multiple choice navigation, independent notes, native dropdowns/switches, connector/account/permission/take-control actions, input visibility, mode/reset/restart state, static gallery, localization, and lifecycle cleanup.');
