-- clyde-lsp in Neovim 0.11 or later: put this in your init.lua (or in
-- ~/.config/nvim/lsp/clyde_ls.lua without the last line).
-- CLEAN_HOME (the Clean installation) makes StdEnv searched; add your own
-- source folders to searchPaths.
vim.filetype.add({ extension = { icl = "clean", dcl = "clean" } })

vim.lsp.config("clyde_ls", {
  cmd = { "clyde-lsp" },             -- or the full path to it
  filetypes = { "clean" },
  root_markers = { ".git", "*.clyde" },
  init_options = {
    searchPaths = {},               -- e.g. { vim.fn.getcwd(), os.getenv("CLEAN_HOME") .. "/lib/StdEnv" }
  },
})
vim.lsp.enable("clyde_ls")
