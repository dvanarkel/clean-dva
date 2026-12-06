# clyde-lsp in Zed

Zed runs language servers through extensions, and an extension for a new
language needs its tree-sitter grammar (Zed has none for Clean yet) plus a
small piece of Rust that tells Zed how to start the server. The Rust part
is a few lines (`zed_extension_api`: `language_server_command` returning
`clyde-lsp` from the PATH); the grammar is the real work. Until someone
writes one, use Neovim, Helix, Emacs or VS Code, whose configurations are
next to this folder.
