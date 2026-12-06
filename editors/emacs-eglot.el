;; clyde-lsp in Emacs with Eglot (Emacs 29 or later): add to your init file.
;; There is no Clean major mode in Emacs itself; this makes a minimal one.
(define-derived-mode clean-mode prog-mode "Clean"
  "A minimal mode for Clean sources."
  (setq-local comment-start "// "))
(add-to-list 'auto-mode-alist '("\\.[id]cl\\'" . clean-mode))
(with-eval-after-load 'eglot
  (add-to-list 'eglot-server-programs
               '(clean-mode . ("clyde-lsp" :initializationOptions (:searchPaths [])))))
