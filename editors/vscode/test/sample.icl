implementation module sample

/** The sample module for the grammar test.
	/* nested */ still a comment
*/
import StdEnv, Data.Map
from StdList import map, filter, class length
import qualified Data.Set as Set

:: Tree a = Leaf | Node (Tree a) a (Tree a)
:: *Env = { count :: !Int, name :: String }

//* Doc line
class Container c where
	size :: (c a) -> Int

instance Container Tree where
	size Leaf = 0
	size (Node l _ r) = size l + 1 + size r

fib :: !Int -> Int
fib n
	| n < 2 = n
	| otherwise = fib (n-1) + fib (n-2)

(+++) infixr 5 :: ![a] [a] -> [a]
(+++) xs ys = xs ++ ys

Start :: *World -> (Int, String, Char, Real, *World)
Start w
	# s = "a \"quoted\" string\n"
	# c = '\t'
	= case fib 10 of
		55 -> (0x1F, s, c, 1.5E3, w)
		_  -> let x = True in (if x 1 2, s, 'a', 2.0, w)

addI :: !Int !Int -> Int
addI a b = code inline {
	addI
}

inc :: !Int -> Int
inc n = code inline { pushI 1; addI }

dup :: !{#Char} -> Bool
dup s = code {
	push_a 0
	jsr e_StdBool_s||;	| a comment
	bogus_instr 1
	pushB TRUE
} // Clean again
