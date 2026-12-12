; Clean highlights (IDE-123). The patterns do not overlap, so the order
; does not matter to editors that pick the first or the last match.

(line_comment) @comment
(block_comment) @comment

(string) @string
(character) @string.special
(integer) @number
(real) @number
(boolean) @boolean

(keyword) @keyword
[
  "implementation" "definition" "system" "module" "import" "from"
  "class" "instance" "derive" "generic" "foreign"
  "infix" "infixl" "infixr"
] @keyword

(module_name) @type
(type_identifier) @type
(constructor) @constructor
(attribute_variable) @variable.special

(signature name: (identifier) @function)
(signature name: (constructor) @function)
(signature name: (operator_name) @function)
(function_definition name: (identifier) @function)
(function_definition name: (constructor) @function)
(function_definition name: (operator_name) @function)
(generic_definition name: (identifier) @function)
(class_definition name: (identifier) @type)
(class_definition name: (operator_name) @type)
(instance_definition class: (identifier) @type)
(instance_definition class: (operator_name) @type)

(qualified_name) @variable

(operator) @operator
[
  "::" "=" "|" "->" "\\" "#" "!" "*" "." ".." ":" "\\\\" "<-" "<-:" "<|-"
  "&" "=:" ":==" "=>" "@" "^" "~"
] @operator

["(" ")" "[" "]" "{" "}"] @punctuation.bracket
["," ";"] @punctuation.delimiter
(type_definition name: (operator_name) @type)
