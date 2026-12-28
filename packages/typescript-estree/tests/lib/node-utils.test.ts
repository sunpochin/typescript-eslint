import * as ts from 'typescript';

import {
  convertTokens,
  getLineAndCharacterFor,
  getLocFor,
  getLocForPositions,
  getPositionFor,
  unescapeStringLiteralText,
} from '../../src/node-utils';

describe(convertTokens, () => {
  function getTokens(code: string): string[] {
    const sourceFile = ts.createSourceFile(
      'test.ts',
      code,
      { languageVersion: ts.ScriptTarget.ESNext },
      /* setParentNodes */ true,
    );

    return convertTokens(sourceFile).map(
      token =>
        `${token.type} ${JSON.stringify(token.value)} [${token.range.join(', ')}]`,
    );
  }

  it('includes the `<` opening a type argument list that is followed by another `<`', () => {
    expect(getTokens('type Bar = ReturnType<<T>(x: T) => number>;'))
      .toMatchInlineSnapshot(`
        [
          "Identifier "type" [0, 4]",
          "Identifier "Bar" [5, 8]",
          "Punctuator "=" [9, 10]",
          "Identifier "ReturnType" [11, 21]",
          "Punctuator "<" [21, 22]",
          "Punctuator "<" [22, 23]",
          "Identifier "T" [23, 24]",
          "Punctuator ">" [24, 25]",
          "Punctuator "(" [25, 26]",
          "Identifier "x" [26, 27]",
          "Punctuator ":" [27, 28]",
          "Identifier "T" [29, 30]",
          "Punctuator ")" [30, 31]",
          "Punctuator "=>" [32, 34]",
          "Identifier "number" [35, 41]",
          "Punctuator ">" [41, 42]",
          "Punctuator ";" [42, 43]",
        ]
      `);
  });

  it('includes the `<` opening the type arguments of a call expression that is followed by another `<`', () => {
    expect(getTokens('const bar = foo<<T>(x: T) => number>();'))
      .toMatchInlineSnapshot(`
        [
          "Keyword "const" [0, 5]",
          "Identifier "bar" [6, 9]",
          "Punctuator "=" [10, 11]",
          "Identifier "foo" [12, 15]",
          "Punctuator "<" [15, 16]",
          "Punctuator "<" [16, 17]",
          "Identifier "T" [17, 18]",
          "Punctuator ">" [18, 19]",
          "Punctuator "(" [19, 20]",
          "Identifier "x" [20, 21]",
          "Punctuator ":" [21, 22]",
          "Identifier "T" [23, 24]",
          "Punctuator ")" [24, 25]",
          "Punctuator "=>" [26, 28]",
          "Identifier "number" [29, 35]",
          "Punctuator ">" [35, 36]",
          "Punctuator "(" [36, 37]",
          "Punctuator ")" [37, 38]",
          "Punctuator ";" [38, 39]",
        ]
      `);
  });

  it('includes the `<` opening a type argument list that is separated from the identifier by a space', () => {
    expect(getTokens('type Bar = ReturnType <<T>(x: T) => number>;'))
      .toMatchInlineSnapshot(`
        [
          "Identifier "type" [0, 4]",
          "Identifier "Bar" [5, 8]",
          "Punctuator "=" [9, 10]",
          "Identifier "ReturnType" [11, 21]",
          "Punctuator "<" [22, 23]",
          "Punctuator "<" [23, 24]",
          "Identifier "T" [24, 25]",
          "Punctuator ">" [25, 26]",
          "Punctuator "(" [26, 27]",
          "Identifier "x" [27, 28]",
          "Punctuator ":" [28, 29]",
          "Identifier "T" [30, 31]",
          "Punctuator ")" [31, 32]",
          "Punctuator "=>" [33, 35]",
          "Identifier "number" [36, 42]",
          "Punctuator ">" [42, 43]",
          "Punctuator ";" [43, 44]",
        ]
      `);
  });

  it('includes the `<` opening a type argument list that is separated from the identifier by a comment', () => {
    expect(getTokens('type Bar = ReturnType /* c */ <<T>(x: T) => number>;'))
      .toMatchInlineSnapshot(`
        [
          "Identifier "type" [0, 4]",
          "Identifier "Bar" [5, 8]",
          "Punctuator "=" [9, 10]",
          "Identifier "ReturnType" [11, 21]",
          "Punctuator "<" [30, 31]",
          "Punctuator "<" [31, 32]",
          "Identifier "T" [32, 33]",
          "Punctuator ">" [33, 34]",
          "Punctuator "(" [34, 35]",
          "Identifier "x" [35, 36]",
          "Punctuator ":" [36, 37]",
          "Identifier "T" [38, 39]",
          "Punctuator ")" [39, 40]",
          "Punctuator "=>" [41, 43]",
          "Identifier "number" [44, 50]",
          "Punctuator ">" [50, 51]",
          "Punctuator ";" [51, 52]",
        ]
      `);
  });

  it('does not duplicate the `<` opening a type argument list that is separated from the next `<` by a space', () => {
    expect(getTokens('type Bar = ReturnType< <T>(x: T) => number>;'))
      .toMatchInlineSnapshot(`
        [
          "Identifier "type" [0, 4]",
          "Identifier "Bar" [5, 8]",
          "Punctuator "=" [9, 10]",
          "Identifier "ReturnType" [11, 21]",
          "Punctuator "<" [21, 22]",
          "Punctuator "<" [23, 24]",
          "Identifier "T" [24, 25]",
          "Punctuator ">" [25, 26]",
          "Punctuator "(" [26, 27]",
          "Identifier "x" [27, 28]",
          "Punctuator ":" [28, 29]",
          "Identifier "T" [30, 31]",
          "Punctuator ")" [31, 32]",
          "Punctuator "=>" [33, 35]",
          "Identifier "number" [36, 42]",
          "Punctuator ">" [42, 43]",
          "Punctuator ";" [43, 44]",
        ]
      `);
  });

  it('keeps a `<<` operator as a single token', () => {
    expect(getTokens('const bar = 1 << 2;')).toMatchInlineSnapshot(`
      [
        "Keyword "const" [0, 5]",
        "Identifier "bar" [6, 9]",
        "Punctuator "=" [10, 11]",
        "Numeric "1" [12, 13]",
        "Punctuator "<<" [14, 16]",
        "Numeric "2" [17, 18]",
        "Punctuator ";" [18, 19]",
      ]
    `);
  });
});

describe(unescapeStringLiteralText, () => {
  it('should not modify content', () => {
    let text = 'amp;';
    expect(unescapeStringLiteralText(text)).toBe(text);
    text = 'test';
    expect(unescapeStringLiteralText(text)).toBe(text);
    text = 'foo&bar&baz;';
    expect(unescapeStringLiteralText(text)).toBe(text);
    text = 'foo&bar&baz;';
    expect(unescapeStringLiteralText(text)).toBe(text);
    text = '&notlisted;';
    expect(unescapeStringLiteralText(text)).toBe(text);
    text = '\u20ac';
    expect(unescapeStringLiteralText(text)).toBe(text);
  });
  it('should handle empty string', () => {
    expect(unescapeStringLiteralText('')).toBe('');
  });
  it('should handle named entities followed by alphanumeric characters', () => {
    expect(unescapeStringLiteralText('&uuml;ber')).toBe('über');
  });
  it('should handle invalid code point modify content', () => {
    expect(unescapeStringLiteralText('&#2013266066;')).toBe('&#2013266066;');
  });
  it('should escape correctly', () => {
    expect(unescapeStringLiteralText('&amp=123&lang=en&amp,&amp;')).toBe(
      '&amp=123&lang=en&amp,&',
    );
    expect(unescapeStringLiteralText('&#1;')).toBe('\u0001');
    expect(unescapeStringLiteralText('&#x0021;')).toBe('!');
    expect(unescapeStringLiteralText('&#0;')).toBe('\u0000');
    expect(unescapeStringLiteralText('&OElig;')).toBe('\u0152');
    expect(unescapeStringLiteralText('&oelig;')).toBe('\u0153');
    expect(unescapeStringLiteralText('&there4;')).toBe('\u2234');
    expect(unescapeStringLiteralText('&#128514;')).toBe('😂');
    expect(
      unescapeStringLiteralText(
        'a\n&lt;&gt;&quot;&apos;&amp;&copy;&#8710;&rx;&#128514;&#0;&#1;',
      ),
    ).toBe(`a\n<>"'&©∆&rx;😂\u0000\u0001`);
  });
});

describe('line and location lookups', () => {
  function createSourceFile(code: string): ts.SourceFile {
    return ts.createSourceFile(
      'test.ts',
      code,
      { languageVersion: ts.ScriptTarget.ESNext },
      true,
    );
  }

  function expectedPosition(sourceFile: ts.SourceFile, pos: number) {
    const { character, line } = sourceFile.getLineAndCharacterOfPosition(pos);
    return { column: character, line: line + 1 };
  }

  it('matches TypeScript line and column across LF, CRLF, CR, and Unicode line breaks', () => {
    const code = 'first\nsecond\r\nthird\rfourth\u2028fifth\u2029sixth';
    const sourceFile = createSourceFile(code);
    const lineStarts = sourceFile.getLineStarts();

    for (let pos = 0; pos <= code.length + 2; pos++) {
      const expected = expectedPosition(sourceFile, pos);
      expect(getLineAndCharacterFor(pos, sourceFile)).toEqual(expected);
      expect(getPositionFor(pos, lineStarts)).toEqual(expected);

      for (const hint of [-1, 0, 2, lineStarts.length - 1, lineStarts.length]) {
        expect(getPositionFor(pos, lineStarts, hint)).toEqual(expected);
      }
    }
  });

  it('handles empty files and single-line files', () => {
    const empty = createSourceFile('');
    expect(getLineAndCharacterFor(0, empty)).toEqual({ column: 0, line: 1 });
    expect(getLocFor([0, 0], empty)).toEqual({
      end: { column: 0, line: 1 },
      start: { column: 0, line: 1 },
    });

    const singleLine = createSourceFile('const x = 1;');
    expect(getLocFor([6, 7], singleLine)).toEqual({
      end: { column: 7, line: 1 },
      start: { column: 6, line: 1 },
    });
  });

  it('matches TypeScript across multi-line ranges, zero-width ranges, reversed ranges, and hints', () => {
    const lines = Array.from({ length: 150 }, (_, index) => `line_${index};`);
    const code = lines.join('\n');
    const sourceFile = createSourceFile(code);
    const lineStarts = sourceFile.getLineStarts();

    const ranges: [number, number][] = [
      [0, 0],
      [0, 5],
      [lineStarts[1], lineStarts[1] + 3],
      [lineStarts[10], lineStarts[10]],
      [lineStarts[10], lineStarts[11] + 2],
      [lineStarts[10], lineStarts[140] + 4],
      [lineStarts[149], code.length],
      [lineStarts[100], lineStarts[5]],
    ];

    const hints = [undefined, -1, 0, 1, 9, 10, 11, 50, 149, 200];

    for (const [start, end] of ranges) {
      const expected = {
        end: expectedPosition(sourceFile, end),
        start: expectedPosition(sourceFile, start),
      };

      expect(getLocFor([start, end], sourceFile)).toEqual(expected);

      for (const hint of hints) {
        expect(getLocForPositions(start, end, lineStarts, hint)).toEqual(
          expected,
        );
      }
    }
  });
});
