; A run button on the Start rule of a main module.
(
  (function_definition name: (constructor) @run @_start)
  (#eq? @_start "Start")
  (#set! tag clean-start)
)
