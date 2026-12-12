; Zed outline: one entry per module header, type, class, instance, generic
; function and function signature. Function clauses are left out: a
; function with several clauses would show up once per clause.
(module_header "module" @context name: (_) @name) @item
(type_definition "::" @context name: (_) @name) @item
(class_definition "class" @context name: (_) @name) @item
(instance_definition "instance" @context class: (_) @name) @item
(generic_definition "generic" @context name: (_) @name) @item
(signature name: (_) @name) @item
