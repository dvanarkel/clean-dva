// External scanner for tree-sitter-clean (IDE-123).
//
// _bol: a zero-width token at the first character of a line that starts in
// column 0 (or at the first character of the file). Every top-level item
// starts with one, so a parse error never runs past the next item.
//
// block_comment: Clean's /* */ comments nest.
#include "tree_sitter/parser.h"

enum TokenType { BOL, BLOCK_COMMENT };

void *tree_sitter_clean_external_scanner_create(void) { return NULL; }
void tree_sitter_clean_external_scanner_destroy(void *p) { (void)p; }
unsigned tree_sitter_clean_external_scanner_serialize(void *p, char *b) { (void)p; (void)b; return 0; }
void tree_sitter_clean_external_scanner_deserialize(void *p, const char *b, unsigned n) { (void)p; (void)b; (void)n; }

static bool is_ident_char(int32_t c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '`';
}

// A line in column 0 that continues the item above it: `where`, `with`,
// `special` or `code` blocks of an instance, a class or a function, or a line
// that starts with = | } ] ) , ; (a guard or a closing bracket).
static bool continues_item(TSLexer *lexer) {
  int32_t c = lexer->lookahead;
  if (c == '=' || c == '|' || c == '}' || c == ']' || c == ')' || c == ',' || c == ';') return true;
  static const char *const words[] = {"where", "with", "special", "code", NULL};
  if (c != 'w' && c != 's' && c != 'c') return false;
  char buf[8];
  unsigned n = 0;
  while (n < 7 && is_ident_char(lexer->lookahead)) {
    buf[n++] = (char)lexer->lookahead;
    lexer->advance(lexer, false);
  }
  if (is_ident_char(lexer->lookahead)) return false;
  buf[n] = 0;
  for (unsigned i = 0; words[i]; i++) {
    const char *w = words[i];
    unsigned j = 0;
    while (w[j] && w[j] == buf[j]) j++;
    if (!w[j] && !buf[j]) return true;
  }
  return false;
}

static bool block_comment_body(TSLexer *lexer) {
  // just past '/', at '*'
  lexer->advance(lexer, false);
  unsigned depth = 1;
  while (!lexer->eof(lexer)) {
    int32_t c = lexer->lookahead;
    lexer->advance(lexer, false);
    if (c == '*' && lexer->lookahead == '/') {
      lexer->advance(lexer, false);
      if (--depth == 0) break;
    } else if (c == '/' && lexer->lookahead == '*') {
      lexer->advance(lexer, false);
      depth++;
    }
  }
  lexer->mark_end(lexer);
  lexer->result_symbol = BLOCK_COMMENT;
  return true;
}

static bool block_comment(TSLexer *lexer) {
  // at '/'
  lexer->advance(lexer, false);
  if (lexer->lookahead != '*') return false;
  return block_comment_body(lexer);
}

bool tree_sitter_clean_external_scanner_scan(void *p, TSLexer *lexer, const bool *valid) {
  (void)p;
  bool newline = lexer->get_column(lexer) == 0;
  while (lexer->lookahead == ' ' || lexer->lookahead == '\t' || lexer->lookahead == '\r' ||
         lexer->lookahead == '\n' || lexer->lookahead == '\f') {
    if (lexer->lookahead == '\n') newline = true;
    lexer->advance(lexer, true);
  }
  if (lexer->eof(lexer)) return false;
  if (valid[BOL] && newline && lexer->get_column(lexer) == 0) {
    // A comment in column 0 is not an item: let it be an extra.
    if (lexer->lookahead == '/') {
      lexer->mark_end(lexer);
      lexer->advance(lexer, false);
      if (lexer->lookahead == '*' && valid[BLOCK_COMMENT]) return block_comment_body(lexer);
      if (lexer->lookahead == '/' || lexer->lookahead == '*') return false;
      lexer->result_symbol = BOL;
      return true;
    }
    lexer->mark_end(lexer);
    if (continues_item(lexer)) return false;
    lexer->result_symbol = BOL;
    return true;
  }
  if (valid[BLOCK_COMMENT] && lexer->lookahead == '/') {
    return block_comment(lexer);
  }
  return false;
}
