/**
 * A forgiving tree-sitter grammar for Clean (IDE-123).
 *
 * It does not try to be Clean's grammar. A file is a list of items, each
 * starting at a line whose first character is in column 0 (the external
 * scanner emits `_bol` there). An item is recognised by its first tokens
 * (module header, import, type definition, class, instance, function
 * signature or clause) and the rest of it is a run of tokens with nested
 * brackets. A syntax error therefore stays inside its own item, which is
 * what an editor needs for highlighting, the outline and brackets; clyde-lsp
 * reports the real errors.
 *
 * @file Clean grammar for tree-sitter
 * @license BSD-2-Clause
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// Words that start an item; inside an item they are ordinary tokens.
const ITEM_WORDS = [
  '::', 'implementation', 'definition', 'module', 'import', 'from',
  'class', 'instance', 'derive', 'generic', 'foreign', 'system',
];

/**
 * The tokens of an item other than names and brackets.
 * @param {GrammarSymbols<string>} $
 */
function plainTokens($) {
  return [
    $.keyword,
    $.boolean,
    $.qualified_name,
    $.operator,
    $.integer,
    $.real,
    $.string,
    $.character,
    ',', ';', '=', '|', '->', '\\', '#', '!', '*', '.', '..', ':', '\\\\',
    '<-', '<-:', '<|-', '&', '=:', ':==', '=>', '@', '^', '~',
    'infix', 'infixl', 'infixr',
  ];
}

module.exports = grammar({
  name: 'clean',

  externals: $ => [$._bol, $.block_comment],

  extras: $ => [/\s/, $.line_comment, $.block_comment],

  word: $ => $.identifier,

  conflicts: $ => [],

  rules: {
    source_file: $ => repeat(seq($._bol, $._item)),

    _item: $ => choice(
      $.module_header,
      $.import,
      $.type_definition,
      $.class_definition,
      $.instance_definition,
      $.derive_definition,
      $.generic_definition,
      $.foreign_export,
      $.signature,
      $.function_definition,
      $.other_definition,
    ),

    module_header: $ => seq(
      optional(choice('implementation', 'definition', 'system')),
      'module',
      field('name', $.module_name),
      repeat($._token),
    ),

    import: $ => seq(
      choice('import', 'from'),
      repeat($._type_token),
    ),

    type_definition: $ => seq(
      '::',
      repeat(choice('*', '.', '!', $.attribute_variable)),
      field('name', choice(alias($.constructor, $.type_identifier), alias($.identifier, $.type_identifier), $._operator_name)),
      repeat($._type_token),
    ),

    class_definition: $ => seq(
      'class',
      field('name', choice($.identifier, alias($.constructor, $.type_identifier), $._operator_name, alias($.operator, $.operator_name))),
      repeat($._type_token),
    ),

    instance_definition: $ => seq(
      'instance',
      field('class', choice($.identifier, alias($.constructor, $.type_identifier), $._operator_name, alias($.operator, $.operator_name), $.qualified_name)),
      repeat($._token),
    ),

    derive_definition: $ => seq('derive', repeat($._token)),

    generic_definition: $ => seq(
      'generic',
      field('name', choice($.identifier, alias($.constructor, $.type_identifier))),
      repeat($._token),
    ),

    foreign_export: $ => seq('foreign', repeat($._token)),

    signature: $ => prec(1, seq(
      field('name', $._function_name),
      choice(
        seq($._fixity, repeat($._type_token)),
        seq('::', repeat($._type_token)),
      ),
    )),

    function_definition: $ => prec(-1, seq(
      field('name', $._function_name),
      repeat($._token),
    )),

    other_definition: $ => seq($._plain_token, repeat($._token)),

    _fixity: $ => prec.right(2, seq(choice('infix', 'infixl', 'infixr'), optional($.integer))),

    _function_name: $ => choice($.identifier, $.constructor, $._operator_name),

    _operator_name: $ => prec(1, seq('(', alias(choice($.operator, $.identifier), $.operator_name), ')')),

    module_name: $ => /[A-Za-z_][A-Za-z0-9_`]*(\.[A-Za-z_][A-Za-z0-9_`]*)*/,

    attribute_variable: $ => token(seq(/[a-z][A-Za-z0-9_`]*/, ':')),

    _token: $ => choice(
      $.identifier,
      $.constructor,
      $._token_no_name,
    ),

    _token_no_name: $ => choice($._plain_token, ...ITEM_WORDS),

    // Tokens that never start a recognised item.
    _plain_token: $ => choice(
      ...plainTokens($),
      $.parenthesized,
      $.list,
      $.braces,
    ),

    // In type definitions, signatures and classes a capitalised name is a
    // type; the brackets keep that context.
    _type_token: $ => choice(
      $.identifier,
      alias($.constructor, $.type_identifier),
      ...plainTokens($),
      ...ITEM_WORDS,
      alias($._type_parenthesized, $.parenthesized),
      alias($._type_list, $.list),
      alias($._type_braces, $.braces),
    ),

    _type_parenthesized: $ => seq('(', repeat($._type_token), ')'),
    _type_list: $ => seq('[', repeat($._type_token), ']'),
    _type_braces: $ => seq('{', repeat($._type_token), '}'),

    keyword: $ => choice(
      'let', 'in', 'case', 'of', 'if', 'where', 'with', 'otherwise',
      'dynamic', 'special', 'code', 'inline', 'export', 'ccall', 'stdcall',
      'qualified', 'as', 'hiding', 'default',
    ),

    boolean: $ => choice('True', 'False'),

    parenthesized: $ => seq('(', repeat($._token), ')'),
    list: $ => seq('[', repeat($._token), ']'),
    braces: $ => seq('{', repeat($._token), '}'),

    identifier: $ => /[a-z_`][A-Za-z0-9_`]*/,
    constructor: $ => /[A-Z][A-Za-z0-9_`]*/,

    qualified_name: $ => token(seq(
      '\'', /[A-Za-z_][A-Za-z0-9_`.]*/, '\'', '.',
      choice(/[A-Za-z_][A-Za-z0-9_`]*/, /[~@#$%^?!+\-*<>\\/|&=:]+/),
    )),

    operator: $ => /[~@#$%^?!+\-*<>\\/|&=:.]+/,

    integer: $ => token(choice(
      /0x[0-9A-Fa-f]+/,
      /[0-9]+/,
    )),

    real: $ => token(/[0-9]+\.[0-9]+([eE][+-]?[0-9]+)?|[0-9]+[eE][+-]?[0-9]+/),

    string: $ => token(seq('"', repeat(choice(/[^"\\\n]+/, /\\./)), '"')),
    character: $ => token(seq('\'', repeat(choice(/[^'\\\n]+/, /\\./)), '\'')),

    line_comment: $ => token(seq('//', /[^\n]*/)),
  },
});
