// examples-small.js, made by tools/small_examples.py from examples_claude/examples/small
// (the classic programs of the Clean distribution's Small Examples; BACKLOG REL-54)
export const SMALL = [
	{
		"id": "small/acker",
		"name": "acker",
		"what": "Ackermann 3 7",
		"src": "module acker\n\n//\tThe Ackermann function.\n\nimport StdInt\n    \nAcker::Int Int -> Int\nAcker 0 j =\tj + 1\nAcker i 0 = Acker (i - 1) 1\nAcker i j = Acker (i - 1) (Acker i (j - 1))\n\nStart::Int\nStart = Acker 3 7\n"
	},
	{
		"id": "small/nfib",
		"name": "nfib",
		"what": "nfib 30 with Ints",
		"src": "module nfib\n\n/*\nThe nfib function.\n\nTo obtain maximum performance guards are used instead of\npattern matching.\n*/\n\nimport StdInt\n\nNfib::Int -> Int\nNfib n\t| n < 2 = \t1\n\t\t\t\t= \tNfib (n - 1) + Nfib (n - 2) + 1\n\nStart::Int\nStart = Nfib 30\n"
	},
	{
		"id": "small/rfib",
		"name": "rfib",
		"what": "nfib 26 with Reals",
		"src": "module rfib\n\n/*\nThe Nfib function using reals.\n\nTo obtain maximum performance guards are used instead of\npattern matching.\n\nTo generate an application for this program the Clean 0.8\napplication should be set to at least 1.1 Mb. To launch the\ngenerated application another 150K of free memory is needed.\n\nOn a machine without a math coprocessor the execution of this\nprogram might take a (very) long time. Use a smaller start value.\n*/\n\nimport StdReal\n\nNfib::Real -> Real\nNfib n\t| n < 1.5\t=  1.0\n\t\t\t\t\t=\tNfib (n - 1.0) + Nfib (n - 2.0) + 1.0\n\t\t\t\t\t  \nStart::Real\nStart = Nfib 26.0\n"
	},
	{
		"id": "small/tak",
		"name": "tak",
		"what": "Takeuchi 24 16 8",
		"src": "module tak\n\n/*\nThe Takeuchi function.\n\nTo generate an application for this program the Clean 0.8\napplication should be set to at least 1.1 Mb. To launch the\ngenerated application another 150K of free memory is needed.\n*/\n\nimport StdClass; // RWS\nimport StdInt\n\nTak::Int Int Int -> Int\nTak x y\tz | x<=y\t=  z\n\t\t\t\t\t=  Tak\t(Tak (dec x) y z)\n\t\t\t\t\t\t\t(Tak (dec y) z x)\n\t\t\t\t\t\t\t(Tak (dec z) x y)\n\nStart::Int\nStart = Tak 24 16 8\n"
	},
	{
		"id": "small/twice",
		"name": "twice",
		"what": "Twice Twice Twice Twice inc 0, lazy",
		"src": "module twice\n\n/*\nThe Twice function.\n\nIncrease stack size and heap size to 1m to run this program.\n\nAn integer (0) is incremented 65536 times using the higher\norder function Twice.\n*/\n\nimport StdClass, StdInt\n\nTwice::(x -> x) x -> x\nTwice f x =  f (f x)\n\nStart::Int\nStart = Twice Twice Twice Twice inc 0\n"
	},
	{
		"id": "small/stwice",
		"name": "stwice",
		"what": "Twice Twice Twice Twice inc 0, strict",
		"src": "module stwice\n\n/*\nThe strict Twice function.\n\nAn integer (0) is incremented 65536 times using the higher\norder function Twice. The Twice function has a local\nstrictness annotation which makes it more efficient.\n\nTo generate an application for this program the Clean 0.8\napplication should be set to at least 1.1 Mb. To launch the\ngenerated application another 400K of free memory is needed.\n*/\n\nimport StdEnv\n\nTwice::(a -> a) a -> a\nTwice f x\t#! evalfx = f x\n\t\t\t=  f evalfx\n\nStart::Int\nStart = Twice Twice Twice Twice inc 0\n"
	},
	{
		"id": "small/revtwice",
		"name": "revtwice",
		"what": "a list reversed 65536 times",
		"src": "module revtwice\n\n/*\nReversing a list a number of times using Twice.\n\nIncrease stack size to 1m and heap size to 2m to run this program.\n\nA list containing 25 integers is reversed 65536 times by means\nof four applications of the higher order function Twice.\n*/\n\nimport StdInt, StdEnum\n\nRevv:: [Int] -> [Int]\nRevv l  =  Rev l []\nwhere\n\tRev::[Int] [Int] -> [Int]\n\tRev [x:r] list\t=  Rev r [x : list]\n\tRev []    list\t=  list\n\nTwice::(x -> x) x -> x\nTwice f x =  f (f x)\n\nStart::[Int]\nStart = Twice Twice Twice Twice Revv [1..25]\n\n"
	},
	{
		"id": "small/reverse",
		"name": "reverse",
		"what": "a list reversed 1000 times",
		"src": "module reverse\n\n//\tA list containing n elements will be reversed n times.\n\nimport StdEnv\n\nNrOfTimes :== 1000\n\t\n//\tReversing a list of n integers n times.\n\nMyReverse::Int -> Int\nMyReverse n =  last (Rev_n n [1..n])\nwhere\n\tRev_n::Int [Int] -> [Int]\n\tRev_n 1 list\t=  Rev list []\n\tRev_n n list\t=  Rev_n (n - 1) (Rev list [])\n\n\tRev::[Int] [Int] -> [Int]\n\tRev [x:r]\tlist\t=  Rev r [x : list]\n\tRev []\t\tlist\t=  list\n\n\n//\tThe Start rule.\n\nStart::Int\nStart = MyReverse NrOfTimes\n\n"
	},
	{
		"id": "small/fsieve",
		"name": "fsieve",
		"what": "the 3000th prime",
		"src": "module fsieve\n\n/*\nThe Fast Sieve of Eratosthenes.\n\nA sequential and optimized version of the sieve of Eratosthenes.\nThe program calculates a list of the first NrOfPrime primes.\nThe result of the program is the NrOfPrimes'th prime.\n\nStrictness annotations have been added because the strictness analyser\nis not able to deduce all strictness information. Removal of these !'s\nwill make the program about 20% slower.\n\nOn a machine without a math coprocessor the execution of this\nprogram might take a (very) long time. Set NrOfPrimes to a smaller value.\n*/\n\nimport StdClass; // RWS\nimport StdInt, StdReal\n     \nNrOfPrimes :== 3000 \n\t\n//\tThe sieve algorithm: generate an infinite list of all primes.\n\nPrimes::[Int]\nPrimes = pr where pr = [5 : Sieve 7 4 pr]\n\nSieve::Int !Int [Int] -> [Int]\nSieve g i prs\n\t| IsPrime prs g (toInt (sqrt (toReal g)))\t=  [g : Sieve` g i prs]\n\t\t\t\t\t\t\t\t\t\t\t\t=  Sieve (g + i) (6 - i) prs\n\nSieve`::Int Int [Int] -> [Int]\nSieve` g i prs =  Sieve (g + i) (6 - i) prs\n\nIsPrime::[Int] !Int Int -> Bool\nIsPrime [f:r] pr bd | f>bd \t\t\t=  True\n\t\t\t\t\t| pr rem f==0\t=  False\n\t\t\t\t\t\t\t\t\t=  IsPrime r pr bd\n\t\t\t\t\t\t\t\t  \n//\tSelect is used to get the NrOfPrimes'th prime from the infinite list.\n\nSelect::[x] Int -> x\nSelect [f:r] 1 =  f\nSelect [f:r] n =  Select r (n - 1)\n\n\n/*\tThe Start rule: Select the NrOfPrimes'th prime from the list of primes\n\tgenerated by Primes.\n*/\n\nStart::Int\nStart = Select [2, 3 : Primes] NrOfPrimes\n"
	},
	{
		"id": "small/sieve",
		"name": "sieve",
		"what": "the first 1000 primes",
		"src": "module sieve\n\n//\tThe standard Sieve of Eratosthenes.\n\nimport StdEnv\n     \nNrOfPrimes :== 1000 \n\t\n//\tThe sieve algorithm: generate an infinite list of all primes.\n\nStart = take NrOfPrimes (sieve [2..])\nwhere\t\t\t\t\t\t\t\t  \n\tsieve [prime:rest] = [prime : sieve (filter prime rest)]\n\t\n\tfilter p [h:tl]\t| h rem p == 0\t= filter p tl\n\t\t\t\t\t\t\t\t\t= [h : filter p tl]\n\tfilter p []\t\t\t\t\t\t= []\n"
	},
	{
		"id": "small/e",
		"name": "e",
		"what": "200 digits of e",
		"src": "module e\n\n/*\nApproximation of the number e.\n\nResult: A list containing the first NrDigits digits of e = [2,7,1,8,2,8,1,8,2,8,...].\n*/\n\nimport StdEnv\n\nNrDigits :== 200\t// The number of digits of the approximation of e\n\n//\tApproximating e:\n\nApprox_e::[Int]\nApprox_e =\t[2:Expan ones] where ones= [1:ones]\n\n//\tExpan expects an infinite list of ones and returns an infinite\n//\tlist containing the digits of the fraction of e ([7,1,8,2,8,...]).\n\nExpan::[Int] -> [Int]\nExpan f\t= [hd ten:Expan\t(tl ten)]\n\twhere \n\t\tten = Ten 2 f\n\n\t\tTen::Int [Int] -> [Int]\n\t\tTen c [p:q]\t| Safe k c\t= \t[k / c,  k rem c  + a1 : b1]\n\t\t\t\t\t\t\t\t= \t[(k + a1) / c, (k + a1) rem c : b1]\n\t\twhere \n\t\t\ta1\t=\thd ten\n\t\t\tb1\t=\ttl ten\n\t\t\tten\t=\tTen (c+1) q\n\t\t\tk\t=\t10 * p\n\nSafe::Int Int -> Bool\nSafe k c =   k/c  ==  (k + 9)/c \n\n/*\nThe Start rule\treturns the first NrDigits elements of the\n\t\t\t\tlist of digits returned by the function\n\t\t\t\t'Approx_e' by means of the function take.\n*/\n\t\nStart::[Int]\nStart = take NrDigits Approx_e\n"
	},
	{
		"id": "small/hamming",
		"name": "hamming",
		"what": "the first 300 Hamming numbers",
		"src": "module hamming\n\n/*\nThe Hamming Function.\n\nThe result of this program is a list of the first NrElements numbers\nhaving only 2, 3 and 5 as prime factors. Result:\n\n\t[1,2,3,4,5,6,8,9,10,12,15,16,18,20,24,25,...].\n\nRun the program with the Show Constructors option on (Application options)\n*/\n\nimport StdEnv\n\n/*\tHam (the Hamming function) returns an infinite list of numbers\n\thaving two, three and five as only prime factors by recursively\n\tmapping the functions ((*) 2), ((*) 3) and ((*) 5) over the list of\n\tHamming numbers found sofar and merging these lists into one.\n\n\tThe definition of y specifies a cyclic graph to be used yielding a\n\tpolynomial complexity in stead of an exponential one.  \n\n\tThe argument lists of merge never end with a Nil \n\tand they are not Nil initially, so\n\tthe definition of merge can be specified for 'infinite' lazy lists\n\tleaving out special cases for empty lists.\t\n*/\n\nHam::[Int]\nHam\t=\ty\nwhere\n\ty\t=\t[1:merge (merge (map ((*) 2) y) (map ((*) 3) y)) (map ((*) 5) y)]\n\n\tmerge f=:[a:b]\tg=:[c:d]\n\t\t| a<c\t\t=  [a: merge b g]\n\t\t| a==c\t\t=  merge f d\n\t\t| otherwise\t=  [c: merge f d]\n\t\t\t\t\t\t\t\t\t\nStart::[Int]\nStart = take NrElements Ham\n\nNrElements :== 300\t// The number of Hamming numbers to be calculated.\n\n"
	},
	{
		"id": "small/lqueen",
		"name": "lqueen",
		"what": "8 queens with lists: solutions and the first one",
		"src": "module lqueen\n\n//\tThe Queens Problem, slow version.\n\nimport StdEnv\n\t\nBoardSize :== 8 // The size of the chessboard.\n\n//\tFinding all solutions for the queens problem.\n\t\nQueens::Int [Int] [[Int]] -> [[Int]]\nQueens row board boards\n\t| row>BoardSize\t= [board:boards]\n\t| otherwise\t\t= TryCols BoardSize row board boards\n\n//\tThe second alternative of TryCols is added to make sure Save is never\n//\tcalled with an empty list.\n\t\nTryCols::Int Int [Int] [[Int]] -> [[Int]]\nTryCols 0 row board boards\t= \tboards\nTryCols col row [] boards\t= \tTryCols (col-1) row [] queens\nwhere \n\tqueens\t= Queens (row+1) [col] boards\n\t\t\nTryCols col row board boards\n\t| Save col 1 board\t= \tTryCols (col-1) row board queens\t\t\t\t\t \n\t| otherwise\t\t\t= \tTryCols (col-1) row board boards\nwhere \n\tqueens\t= Queens (row+1) [col : board] boards\n\t\t\n\nSave::Int Int [Int] -> Bool\nSave c1 rdiff [c2]\t=  cdiff<>0 && cdiff<>rdiff && cdiff<> 0 - rdiff\nwhere\n\tcdiff = c1 - c2\n\t\t\nSave c1 rdiff [c2:cols]\t\n\t| cdiff==rdiff || cdiff==0 || cdiff==0-rdiff\t= \tFalse\n\t| otherwise\t\t\t\t\t\t\t\t\t\t= \tSave c1 (inc rdiff) cols\nwhere \n\tcdiff = c1 - c2\n\t\t\n\n/*\tThe Start Rule: Calculate the list of solutions, show the first\n\tsolution and the length of that list.\n*/\n\nStart::(Int,[Int])\nStart = (length solutions, hd solutions)\n\twhere \n\t\tsolutions = Queens 1 [] []\n\t\t\t\t\n"
	},
	{
		"id": "small/squeen",
		"name": "squeen",
		"what": "8 queens, strict: solutions and the first one",
		"src": "module squeen\n\n/*\nThe Queens Problem.\n\nOr: How to put n queens on a n*n chessboard in such a way that they\ncannot attack each other.\n\t\nThe result of this program is the number of possible solutions for\nthe queens problem for a certain boardsize together with one solution.\nWhen BoardSize is 8 the result will be: (92,[4,2,7,3,6,8,5,1]),\nwhich means the queens are on a4, b2, c7, d3, e6, f8, g5 and h1.\n\nStrictness annotations are used at certain points, because that makes\nthis program more than twice as fast (the strictness analyzer is not\nable to deduce this strictness information). However, other Clean programs\nfor the Queens problem exist without strictness annotations added by the \nprogrammer that are only 40% slower than this solution (lqueen.icl).\n\n*/\n\nimport StdEnv\n\nBoardSize :== 8 // The size of the chessboard.\n\n//\tFinding all solutions for the queens problem.\n\t\nQueens::Int [Int] [[Int]] -> [[Int]]\nQueens row board boards\n\t| row>BoardSize\t=  [board : boards]\n\t| otherwise\t\t=  TryCols BoardSize row board boards\n\nTryCols::Int Int [Int] [[Int]] -> [[Int]]\nTryCols 0 row board boards =  boards\nTryCols col row board boards\n\t| Save col 1 board\t=\tTryCols (col-1) row board queens\n\t| otherwise\t\t\t= \tTryCols (col-1) row board boards\nwhere\tqueens\t= Queens (row+1) [col : board] boards\n\n/*\tThe strictness analyzer can't derive strictness for the first and second\n\targument of Save, because they are not used in the first alternative\n\tof that function. However, Save is strict in these arguments (in the\n\tcontext of this program) and adding the strictness annotations speeds\n\tup this program considerably. */\n\nSave::!Int !Int [Int] -> Bool\nSave  c1 rdiff [] =  True\nSave  c1 rdiff [c2:cols]\n\t| cdiff==0 || cdiff==rdiff || cdiff==0-rdiff\t=\tFalse\n\t| otherwise\t\t\t\t\t\t\t\t\t\t=\tSave c1 (rdiff+1) cols\nwhere\tcdiff\t= c1 - c2\n\n/*\tThe Start Rule: Calculate the list of solutions, show the first\n\tsolution and the length of that list. */\n\t\nStart::(Int,[Int])\nStart \t= \t(length solutions, hd solutions)\nwhere\tsolutions\t= Queens 1 [] []\n"
	},
	{
		"id": "small/invperm",
		"name": "invperm",
		"what": "an inverse permutation",
		"src": "module invperm\n\n/*\nInverse Permutation.\n\nInverts the permutation represented by the list InitPerm.\nWhen a permutation of the form (n,n-1,...,2,1) is inverted this\nalgorithm runs in linear time. The average (and worst) case\nbehavior is however quadratic (in the size of the permutation).\n\nRun the program with the Show Constructors option on (Application options)\n*/\n\nimport StdInt, StdMisc\n\n/*\tA permutation (Perm) is represented as a list of integers.\n\tThe resulting inverse permutation (TPerm) is built up as a list of\n\ttuples (TElt) containing an elements and its index, sorted on index.\n*/\n::Perm\t\t:== [Int]\n::Index_new\t:== Int\n::TElt\t\t:== (Index_new,Int)\n::TPerm\t\t:== [TElt]\n\n//\tThe initial permutation.\n//\tinverse: [10,12,17,7,1,11,19,18,3,8,4,6,5,14,15,16,2,9,13].\n\nInitPerm::Perm\nInitPerm = [5,17,9,11,13,12,4,10,18,1,6,2,19,14,15,16,3,8,7]\n\n//\tInvPerm returns the inverse of the permutation p by means of calling Ip.\n\nInvPerm::Perm -> Perm\nInvPerm p =  Ip 1 [] p\n\n/*\tIp inverts a permutation (3rd arg) by using the i'th element of\n\tthe initial permutation as index for i, which becomes the element\n\tof the inverse permutation ('imperative': ip[p[i]] := i). At the\n\tend the indices have to be removed from the inverse by means of \n\tthe function Strip.\n*/\nIp::Index_new TPerm Perm -> Perm\nIp i ip []\t\t=  Strip ip\nIp i ip [e:pr]\t=  Ip (i + 1) (Update_new ip e i) pr\n\n\n/*\tUpdate adds an element to a list of (index,value)-pairs (a TPerm)\n\tthat is sorted on index.\n*/\nUpdate_new::TPerm Index_new Int -> TPerm\nUpdate_new []\t\t\t   i x\t\t\t=  [(i,x)]\nUpdate_new [e=:(j,y) : ar] i x\t| i<j\t=  [(i,x), e : ar]\n\t\t\t\t\t\t\t\t\t\t=  [e : Update_new ar i x]\n\n//\tStrip removes the (superfluous) indices from the resulting permutation.\n\nStrip::TPerm -> Perm\nStrip [] \t\t\t=  []\nStrip [(i,x):ar]\t=  [x : Strip ar]\n \n\n//\tThe Start rule: invert the initial permutation.\n\nStart::Perm\nStart = InvPerm InitPerm\n"
	},
	{
		"id": "small/mulmat",
		"name": "mulmat",
		"what": "a 6x6 matrix product",
		"src": "module mulmat\n\n/*\nMatrix Multiplication.\n\nThis  program  performs  matrix multiplication  on matrices of  integers.\nLists are used to simulate matrices\nThe  initial matrices  (Mat1 & Mat2) can have  arbitrary size (Size). The\nsecond matrix is transposed  first, in order to avoid traversing a matrix\nby column, which is very inefficient. The result of the program shows the\ninitial  matrices  and the  resulting matrix. Run  the program  with  the\n\"Show Constructors\" option on (Application Options).\n*/\n\nimport StdInt, StdString\n\n::Row\t\t:== [Int]\t// A row is a list of integers.\n::Col\t\t:== [Int]\t// A column is a list of integers.\n::Mat\t\t:== [Row]\t// A matrix is a list of rows.\n::TMat\t\t:== [Col]\t// A transposed matrix is a list of columns.\n::Index_new\t:== Int\t\t// An index is an integer.\n\nSize :== 6\t// The size of the matrices.\n\n//\tThe initial matrices\n\nMat1::Mat\nMat1 \t=\t[[  1, 2, 3, 4, 5, 6 ]\t\t// \n\t\t\t,[  0, 1, 2, 3, 4, 5 ]\t\t// \n\t\t\t,[ -1, 0, 1, 2, 3, 4 ]\t\t//\tThe product of these matrices:\n\t\t\t,[ -2,-1, 0, 1, 2, 3 ]\t\t// \n\t\t\t,[ -3,-2,-1, 0, 1, 2 ]\t\t// \n\t\t\t,[ -4,-3,-2,-1, 0, 1 ]]\t\t//\t\t[ 0 -9  0  5  1  7 ]\n\t\t\t\t\t\t\t\t\t\t//\t\t[ 0 -8 -1  4  1  6 ]\nMat2::Mat\t\t\t\t\t\t\t\t//\t\t[ 0 -7 -2  3  1  5 ]\nMat2 \t= \t[[  0, 1, 0, 0, 0,-1 ]\t\t//\t\t[ 0 -6 -3  2  1  4 ]\n\t\t\t,[  1, 0, 1, 1, 0, 1 ]\t\t//\t\t[ 0 -5 -4  1  1  3 ]\n\t\t\t,[ -1, 0, 1,-1, 0, 0 ]\t\t// \t\t[ 0 -4 -5  0  1  2 ]\n\t\t\t,[ -1,-1,-1, 0,-1, 0 ]\t\t// \n\t\t\t,[  1, 0, 1, 0, 1, 0 ]\t\t// \n\t\t\t,[  0,-1,-1, 1, 0, 1 ]]\t\t// \n\n\n//\tMultiplying two matrices.\n\nMulMat::Mat Mat -> Mat\nMulMat m1 m2   =  TMulMat m1 (Transpose m2)\n\nTMulMat::Mat TMat  -> Mat\nTMulMat [r] m2    =  [ MulRow r m2 ]\nTMulMat [r:rs] m2 =  [ MulRow r m2 : TMulMat rs m2 ]\n\nMulRow::Row TMat -> Row\nMulRow r [c]    =  [ Inprodukt r c ]\nMulRow r [c:cs] =  [ Inprodukt r c : MulRow r cs ]\n\nInprodukt::Row Col  -> Int\nInprodukt [] []         =\t0\nInprodukt [a:as] [b:bs] =\ta * b  +  Inprodukt as bs \n\n//\tTransposing a matrix.\n\nTranspose::Mat -> TMat\nTranspose m   =  Transp m 1\n\nTransp::Mat Index_new -> TMat\nTransp m i\t| i == Size =  [ Column m i ]\n\t\t\t\t\t\t=  [ Column m i : Transp m (i + 1) ]\n\nColumn::Mat Index_new -> Col\nColumn [] i      =  []\nColumn [r:rs] i  =  [ Select r i : Column rs i ]\n\nSelect::Row Index_new -> Int\nSelect [a:as] 1  =  a\nSelect [a:as] i  =  Select as (i - 1)\n\n//\tThe Start rule: show the initial matrices and their product.\n\nStart::(Mat,String,Mat,String,Mat)\nStart \t= (m1,\"\\ntimes\\n\",m2,\"\\nbecomes\\n\",MulMat m1 m2)\nwhere \n  \tm1\t= Mat1; m2 = Mat2\n  \t\t\t "
	},
	{
		"id": "small/war_seq",
		"name": "war_seq",
		"what": "Warshall's shortest paths",
		"src": "module war_seq\n\n/*\nSequential version of Warshall's shortest path algorithm\n \nCalculates the lenghts of the shortest paths between all nodes of\na directed graph represented by its adjacency matrix using Warshall's\nalgorithm. The result of the program will be a matrix containing the\nlength of the shortest path between node i and node j on index (i,j).\n\nRun the program with the Show Constructors option on (Application options)\n*/\n\nimport StdClass; // RWS\nimport StdInt\n\n::Row :== [Int]\t// A row is represented as a list of integers.\n::Mat :== [Row]\t// A matrix is represented as a list of rows.\n\nSize :== 6\t\t// The size of the initial matrix.\n\n//\tThe initial matrix.\n\nInitMat::Mat\t\t\t\t\t\t\t\t//\t Shortest path matrix:\nInitMat =\t[[  0,100,100, 13,100,100  ],\t// [  0, 16,100, 13, 20, 20 ]\n\t\t\t[ 100,  0,100,100,  4,  9  ],\t// [ 19,  0,100,  5,  4,  9 ]\n\t\t\t[  11,100,  0,100,100,100  ],\t// [ 11, 27,  0, 24, 31, 31 ]\n\t\t\t[ 100,  3,100,  0,100,  7  ],\t// [ 18,  3,100,  0,  7,  7 ]\n\t\t\t[  15,  5,100,  1,  0,100  ],\t// [ 15,  4,100,  1,  0,  8 ]\n\t\t\t[  11,100,100, 14,100,  0 ]]\t// [ 11, 17,100, 14, 21,  0 ]\n\n\n//\tMiscellaneous functions.\n\nMin::Int Int -> Int\nMin i j | i>j \t=  j\n\t\t\t\t=  i\n\nSelect::[x] Int -> x \nSelect [f:r] 1 =  f\nSelect [f:r] k =  Select r (k - 1)\n\n//\tWarshall's shortest path algorithm.\n\nWarshall::Mat -> Mat\nWarshall mat = \tIterate 1 mat\n\nIterate::Int Mat -> Mat\nIterate i mat\t| i>Size \t=  mat\n\t\t\t\t\t\t\t=  Iterate (i+1) (WarRows i mat (Select mat i))\n\nWarRows::Int Mat Row -> Mat\nWarRows i [] rowi \t\t\t=  []\nWarRows i [rowj:rs] rowi\t=  [ UpdateRow (Select rowj i) rowj rowi : WarRows i rs rowi ]\n\t\nUpdateRow::Int Row Row -> Row\nUpdateRow ji [] [] \t\t\t\t=  []\nUpdateRow ji [jk:rjs] [ik:ris]\t=  [ Min jk (ji + ik) : UpdateRow ji rjs ris ]\n\n//\tThe Start rule: apply Warshall's algorithm on the initial matrix.\n\nStart::Mat\nStart \t= Warshall InitMat\n"
	},
	{
		"id": "small/pascal",
		"name": "pascal",
		"what": "18 rows of Pascal's triangle, as a list of Strings",
		"src": "module pascal\n\n/*\nThe Triangle of Pascal.\n\nThe result of this program is a real triangle of Pascal of height\nHeight, not just a list representing such a triangle:\n\n        1\n       1 1\n      1 2 1\n     1 3 3 1\n    1 4 6 4 1    etc.\n\t\nRun the program using the \"Basic Values Only\" option (Application options).\nUse a non-proportional font for the output (e.g. Monaco 9).\n*/\n\nimport StdEnv\n\n/*\tA row of the triangle is represented by a list of integers,\n\tthe triangle as a list of rows:\n*/\n\n::Row\t\t:== [Int]\n::Triangle\t:== [Row]\n\n//\tSome constants\n\nNrRows :== 18\t//\tNumber of rows to be shown.\nMiddle :== 40\t//\tThe middle of a 80 character line.\n\n//\tMiscellaneous functions\n\nNrOfDigits:: Int -> Int\nNrOfDigits 0\t=  0\nNrOfDigits n\t=  NrOfDigits (n / 10) + 1\n\n//\tCalculating the Triangle.\n\nPascal::Triangle\nPascal = p \nwhere \n\tp = [[1] : [Next a \\\\ a <- p]]\n\n\tNext x =  AddRows [0:x] x\n\n\tAddRows::Row Row -> Row\n\tAddRows [a:x] [b:y] =  [a + b : AddRows x y]\n\tAddRows [a]   []    =  [a]\n\tAddRows []    []    =  []\n\n//\tFormatting the list representing the triangle as a real triangle.\n\nFormatRows::Triangle -> [String]\nFormatRows [f:r] =  [ FormatRow f  +++ \"\\n\" : FormatRows r]\nwhere\n\tFormatRow::Row -> String\n\tFormatRow row\n\t\t=   toString (spaces (Middle - Length_new row/2 ))  +++  FormatElems row \n\n\tFormatElems::Row -> String\n\tFormatElems [f:r] =  \" \" +++ toString f +++  FormatElems r  \n\tFormatElems []    =  \"\"\n\n\tLength_new::Row -> Int\n\tLength_new [f:r] =  NrOfDigits f +  Length_new r + 1\n\tLength_new []\t =  -1\nFormatRows []    =  []\n\n/*\tThe Start rule: The first NrRows rows of the (infinite) triangle\n\treturned by Pascal are taken and shown on the screen as a\n\ttriangle by means of FormatRows.\n*/\n\nStart::[String]\nStart = FormatRows (take NrRows Pascal)\n",
		"basic": true
	},
	{
		"id": "small/str_arit",
		"name": "str_arit",
		"what": "merge sort of a string",
		"src": "module str_arit\n\n/*\nString Arithmetic.\n\nThis program demonstrates string arithmetic by mergesorting the characters of a large string.\n*/\n\nimport StdEnv\n\n//\t*S is needed to create the large string. \n \nmul_S::Int String -> String\nmul_S 0 string =  \"\"\nmul_S n string =  string +++  mul_S (n-1) string \n\n//\tThe mergesort algorithm on strings.\n\nMergeSort::String -> String\nMergeSort str\n\t| len<=1\t= \tstr\n\t| otherwise\t= \tMerge (MergeSort first) (MergeSort second)\nwhere \n\tfirst\t=\tstr%(0,middle - 1)\n\tsecond\t=\tstr%(middle,len - 1)\n\tmiddle\t=\tlen /2\n\tlen\t=\tsize str\n\nMerge::String String -> String\nMerge str  \"\"   =  str\nMerge \"\"   str  =  str\nMerge str1 str2\n\t| ch1<ch2\t= \tch1 +++  Merge (RemoveFirstChar str1) str2 \n\t| otherwise\t= \tch2 +++  Merge str1 (RemoveFirstChar str2) \nwhere \n\tch1\t= str1%(0,0)\n\tch2\t= str2%(0,0)\n\t\t\t\t\t\t\n\nRemoveFirstChar::String -> String\nRemoveFirstChar string =  string%(1,size string-1)\n\n//\tThe Start rule: sort a large string (30*40 characters).\n \nStart::String\nStart \t= MergeSort (mul_S 30 \"Sort this garbage properly, please :-). \")\n"
	}
];
