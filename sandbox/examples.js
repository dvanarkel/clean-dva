// examples.js: the programs in the sandbox's Example menu.
export const EXAMPLES = [
{ name: 'Hello', src: `module hello

import StdEnv

Start = "Hello, world!"
` },
{ name: 'Primes (lazy list)', src: `module primes

import StdEnv

primes :: [Int]
primes = sieve [2..]
where
	sieve [p:xs] = [p : sieve [x \\\\ x <- xs | x rem p <> 0]]

Start = take 50 primes
` },
{ name: 'nfib', src: `module nfib

import StdEnv

nfib :: !Int -> Int
nfib n
	| n < 2 = 1
	= nfib (n - 1) + nfib (n - 2) + 1

Start = nfib 27
` },
{ name: 'Queens', src: `module queens

import StdEnv

queens :: Int -> [[Int]]
queens n = place n
where
	place 0 = [[]]
	place k = [[q:qs] \\\\ qs <- place (k - 1), q <- [1..n] | safe q qs 1]
	safe q [] _ = True
	safe q [c:cs] d = q <> c && abs (q - c) <> d && safe q cs (d + 1)

Start = (length (queens 8), hd (queens 8))
` },
{ name: 'Records and classes', src: `module shapes

import StdEnv

:: Shape = Circle Real | Rect Real Real
:: Item = { name :: String, shape :: Shape }

class area a :: a -> Real
instance area Shape
where
	area (Circle r) = 3.14159 * r * r
	area (Rect w h) = w * h

items = [{name = "dish", shape = Circle 1.5}, {name = "table", shape = Rect 2.0 0.8}]

Start = [(it.name, area it.shape) \\\\ it <- items]
` },
{ name: 'Console input', stdin: 'Ada\n1 2 3 4\n', src: `module console

import StdEnv

// Reads a name and numbers from the Input box below.
Start :: *World -> *World
Start w
	# (io, w) = stdio w
	  (name, io) = freadline io
	  io = io <<< "Hello, " <<< (name % (0, size name - 2)) <<< "!\\n"
	  (n, io) = readNumbers io 0
	  io = io <<< "sum " <<< n <<< "\\n"
	= snd (fclose io w)
where
	readNumbers io acc
		# (ok, i, io) = freadi io
		| ok = readNumbers io (acc + i)
		= (acc, io)
` },
{ name: 'Files', src: `module files

import StdEnv

// Writes a file (see the Files tab), then reads it back.
Start :: *World -> *World
Start w
	# (ok, f, w) = fopen "squares.txt" FWriteText w
	| not ok = abort "cannot open squares.txt"
	# f = foldl (\\f n -> f <<< (n * n) <<< "\\n") f [1..10]
	  (_, w) = fclose f w
	  (_, f, w) = fopen "squares.txt" FReadText w
	  (s, f) = freads f 1000
	  (_, w) = fclose f w
	  (io, w) = stdio w
	  io = io <<< "read back " <<< size s <<< " characters:\\n" <<< s
	= snd (fclose io w)
` },
{ name: 'Type error', src: `module typeerror

import StdEnv

// The compiler's messages show in the Build tab; click one to go to its line.
Start = 1 + "two"
` },
];
