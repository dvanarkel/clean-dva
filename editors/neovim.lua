-- clyde-lsp in Neovim 0.11 or later: put this in your init.lua (or in
-- ~/.config/nvim/lsp/clyde_ls.lua without the last line).
-- CLEAN_HOME (the Clean installation) makes StdEnv searched; add your own
-- source folders to searchPaths.
vim.filetype.add({ extension = { icl = "clean", dcl = "clean" } })

vim.lsp.config("clyde_ls", {
  cmd = { "clyde-lsp" },             -- or the full path to it
  filetypes = { "clean" },
  -- the folder of a .clyde file, else of .git, else the file's own (root_markers
  -- takes file names only: "*.clyde" would match nothing)
  root_dir = function(bufnr, on_dir)
    on_dir(vim.fs.root(bufnr, function(name) return name:match("%.clyde$") ~= nil end)
      or vim.fs.root(bufnr, ".git") or vim.fs.dirname(vim.api.nvim_buf_get_name(bufnr)))
  end,
  init_options = {
    searchPaths = {},               -- e.g. { vim.fn.getcwd(), os.getenv("CLEAN_HOME") .. "/lib/StdEnv" }
  },
})
vim.lsp.enable("clyde_ls")
