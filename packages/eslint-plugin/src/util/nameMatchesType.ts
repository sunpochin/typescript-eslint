import type * as ts from 'typescript';

import * as tsutils from 'ts-api-utils';

/**
 * Whether a string or number literal key with this name is assignable to a
 * non-literal, non-union key type, following TypeScript's assignability rules.
 */
export function nameMatchesType(
  name: string,
  numeric: boolean,
  type: ts.Type,
): boolean {
  if (type.isIntersection()) {
    return type.types.every(part => nameMatchesType(name, numeric, part));
  }

  // `string` index signatures apply to numeric keys too.
  if (tsutils.isIntrinsicAnyType(type) || tsutils.isIntrinsicStringType(type)) {
    return true;
  }

  if (tsutils.isIntrinsicNumberType(type)) {
    return numeric;
  }

  if (tsutils.isTemplateLiteralType(type)) {
    return !numeric && matchesTemplateLiteral(name, type);
  }

  return (
    !numeric &&
    tsutils.isStringMappingType(type) &&
    matchesStringMapping(name, type)
  );
}

/**
 * Matches text against an intrinsic string mapping such as `Uppercase<string>`:
 * applying the mappings must leave it unchanged.
 */
function matchesStringMapping(text: string, type: ts.StringMappingType) {
  const mappings: string[] = [];
  let target: ts.Type = type;
  while (tsutils.isStringMappingType(target)) {
    mappings.unshift(target.symbol.name);
    target = target.type;
  }

  return (
    mappings.reduce(applyStringMapping, text) === text &&
    nameMatchesType(text, false, target)
  );
}

function applyStringMapping(text: string, mapping: string) {
  switch (mapping) {
    case 'Capitalize':
      return text.charAt(0).toUpperCase() + text.slice(1);
    case 'Lowercase':
      return text.toLowerCase();
    case 'Uncapitalize':
      return text.charAt(0).toLowerCase() + text.slice(1);
    default:
      return text.toUpperCase();
  }
}

/**
 * Matches text against a template literal type the way TypeScript does: each
 * placeholder takes text up to the next occurrence of the following delimiter,
 * or a single character when two placeholders are adjacent.
 */
function matchesTemplateLiteral(
  text: string,
  type: ts.TemplateLiteralType,
): boolean {
  const { texts, types } = type;
  const start = texts[0];
  const end = texts[texts.length - 1];
  if (
    text.length < start.length + end.length ||
    !text.startsWith(start) ||
    !text.endsWith(end)
  ) {
    return false;
  }

  const inner = text.slice(start.length, text.length - end.length);
  const parts: string[] = [];
  let position = 0;

  for (const delimiter of texts.slice(1, -1)) {
    const index = delimiter
      ? inner.indexOf(delimiter, position)
      : position < inner.length
        ? position + 1
        : -1;
    if (index === -1) {
      return false;
    }

    parts.push(inner.slice(position, index));
    position = index + delimiter.length;
  }

  parts.push(inner.slice(position));

  return parts.every((part, index) => matchesPlaceholder(part, types[index]));
}

// TypeScript distributes unions and folds literals into the surrounding text,
// so a placeholder is always a non-literal type such as `string` or `number`.
function matchesPlaceholder(text: string, type: ts.Type): boolean {
  if (tsutils.isIntrinsicNumberType(type)) {
    return text !== '' && Number.isFinite(Number(text));
  }

  if (tsutils.isIntrinsicBigIntType(type)) {
    return /^-?(?:0|[1-9]\d*|0[bB][01]+|0[oO][0-7]+|0[xX][\da-fA-F]+)$/.test(
      text,
    );
  }

  return nameMatchesType(text, false, type);
}
