import { module, test } from 'qunit';
import type { Element, Text } from 'hast';
import {
  SR_ONLY_CLASS,
  createDiffMarker,
  createDiffMarkerSpacer,
  getClassList,
  transformerDiffMarkers,
} from 'ember-showdown-shiki/diff-markers';

function line(classes: string, children: Element['children'] = []): Element {
  return {
    type: 'element',
    tagName: 'span',
    properties: { class: classes },
    children,
  };
}

function codeWithLines(lines: Element[]): Element {
  return {
    type: 'element',
    tagName: 'code',
    properties: {},
    children: lines,
  };
}

function serialize(node: Element | Text): string {
  if (node.type === 'text') {
    return node.value;
  }

  const className = node.properties['class'];
  const classAttr = className
    ? ` class="${Array.isArray(className) ? className.join(' ') : className}"`
    : '';
  const ariaHidden =
    node.properties['aria-hidden'] === 'true' ||
    node.properties['aria-hidden'] === true
      ? ' aria-hidden="true"'
      : '';
  const inner = node.children
    .map((child) => serialize(child as Element | Text))
    .join('');
  return `<${node.tagName}${classAttr}${ariaHidden}>${inner}</${node.tagName}>`;
}

module('Unit | diff-markers', function () {
  test('sr-only class is scoped to the addon', function (assert) {
    assert.strictEqual(SR_ONLY_CLASS, 'shiki-diff-marker__sr-only');
    assert.notStrictEqual(SR_ONLY_CLASS, 'sr-only');
  });

  test('createDiffMarker exposes accessible label and aria-hidden symbol', function (assert) {
    const add = createDiffMarker('add');
    const remove = createDiffMarker('remove');

    assert.deepEqual(getClassList(add), ['diff-marker', 'diff-marker--add']);
    assert.strictEqual(
      (add.children[0] as Element).properties['class'],
      SR_ONLY_CLASS,
    );
    assert.strictEqual(
      ((add.children[0] as Element).children[0] as Text).value,
      'added ',
    );
    assert.strictEqual(
      (add.children[1] as Element).properties['aria-hidden'],
      'true',
    );
    assert.strictEqual(
      ((add.children[1] as Element).children[0] as Text).value,
      '+',
    );

    assert.strictEqual(
      ((remove.children[0] as Element).children[0] as Text).value,
      'removed ',
    );
    assert.strictEqual(
      ((remove.children[1] as Element).children[0] as Text).value,
      '-',
    );
  });

  test('spacer is aria-hidden', function (assert) {
    const spacer = createDiffMarkerSpacer();
    assert.deepEqual(getClassList(spacer), [
      'diff-marker',
      'diff-marker--spacer',
    ]);
    assert.strictEqual(spacer.properties['aria-hidden'], 'true');
  });

  test('transformer adds +, -, and spacer once for diff lines', function (assert) {
    const addLine = line('line diff add');
    const removeLine = line('line diff remove');
    const plainLine = line('line');
    const code = codeWithLines([addLine, removeLine, plainLine]);

    const transformer = transformerDiffMarkers();
    transformer.code!.call({} as never, code);

    assert.strictEqual(
      getClassList(addLine.children[0] as Element).join(' '),
      'diff-marker diff-marker--add',
    );
    assert.strictEqual(
      getClassList(removeLine.children[0] as Element).join(' '),
      'diff-marker diff-marker--remove',
    );
    assert.strictEqual(
      getClassList(plainLine.children[0] as Element).join(' '),
      'diff-marker diff-marker--spacer',
    );

    // Serialized HTML shape matches what CSS / AT expect
    assert.strictEqual(
      serialize(addLine.children[0] as Element),
      `<span class="diff-marker diff-marker--add"><span class="${SR_ONLY_CLASS}">added </span><span aria-hidden="true">+</span></span>`,
    );
    assert.strictEqual(
      serialize(removeLine.children[0] as Element),
      `<span class="diff-marker diff-marker--remove"><span class="${SR_ONLY_CLASS}">removed </span><span aria-hidden="true">-</span></span>`,
    );
    assert.strictEqual(
      serialize(plainLine.children[0] as Element),
      '<span class="diff-marker diff-marker--spacer" aria-hidden="true">\u00a0</span>',
    );

    // Running again must not duplicate markers
    transformer.code!.call({} as never, code);
    assert.strictEqual(addLine.children.length, 1, 'add marker not duplicated');
    assert.strictEqual(
      removeLine.children.length,
      1,
      'remove marker not duplicated',
    );
    assert.strictEqual(plainLine.children.length, 1, 'spacer not duplicated');
  });

  test('transformer no-ops when there are no add/remove lines', function (assert) {
    const plainLine = line('line');
    const code = codeWithLines([plainLine]);

    transformerDiffMarkers().code!.call({} as never, code);

    assert.strictEqual(plainLine.children.length, 0);
  });
});
