import type { Element } from 'hast';
import type { ShikiTransformer } from 'shiki';

export const SR_ONLY_CLASS = 'shiki-diff-marker__sr-only';

export function getClassList(hast: Element): string[] {
  const className = hast.properties['class'];
  return Array.isArray(className)
    ? className.map(String)
    : String(className ?? '')
        .split(/\s+/)
        .filter(Boolean);
}

export function createDiffMarker(kind: 'add' | 'remove'): Element {
  const label = kind === 'add' ? 'added' : 'removed';
  const symbol = kind === 'add' ? '+' : '-';

  return {
    type: 'element',
    tagName: 'span',
    properties: {
      class: `diff-marker diff-marker--${kind}`,
    },
    children: [
      {
        type: 'element',
        tagName: 'span',
        properties: {
          class: SR_ONLY_CLASS,
        },
        children: [{ type: 'text', value: `${label} ` }],
      },
      {
        type: 'element',
        tagName: 'span',
        properties: {
          'aria-hidden': 'true',
        },
        children: [{ type: 'text', value: symbol }],
      },
    ],
  };
}

export function createDiffMarkerSpacer(): Element {
  return {
    type: 'element',
    tagName: 'span',
    properties: {
      class: 'diff-marker diff-marker--spacer',
      'aria-hidden': 'true',
    },
    children: [{ type: 'text', value: '\u00a0' }],
  };
}

/**
 * Injects real +/- markers into the HAST tree for data-diff blocks.
 * Uses DOM text (not CSS content) so screen readers can announce additions/removals.
 *
 * Must run in the `code` hook (not `line`): transformerNotationDiff applies
 * `add` / `remove` / `has-diff` during its own `code` hook. Register this
 * transformer after transformerNotationDiff so those classes exist here.
 *
 * Styling targets `pre.has-diff .diff-marker` — no extra `diff-markers` class —
 * because `.diff-marker` nodes are only emitted when this transformer is enabled.
 */
export function transformerDiffMarkers(): ShikiTransformer {
  return {
    name: 'ember-showdown-shiki:diff-markers',
    code(hast) {
      const lines = hast.children.filter(
        (child): child is Element =>
          child.type === 'element' && child.tagName === 'span',
      );
      const isDiff = lines.some((line) => {
        const classes = getClassList(line);
        return classes.includes('add') || classes.includes('remove');
      });

      if (!isDiff) {
        return;
      }

      for (const line of lines) {
        const hasMarker = line.children.some(
          (child) =>
            child.type === 'element' &&
            getClassList(child).includes('diff-marker'),
        );

        if (hasMarker) {
          continue;
        }

        const classes = getClassList(line);

        if (classes.includes('add')) {
          line.children.unshift(createDiffMarker('add'));
        } else if (classes.includes('remove')) {
          line.children.unshift(createDiffMarker('remove'));
        } else {
          line.children.unshift(createDiffMarkerSpacer());
        }
      }
    },
  };
}
