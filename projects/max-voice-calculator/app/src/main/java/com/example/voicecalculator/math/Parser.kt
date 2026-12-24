package com.example.voicecalculator.math

/**
 * AST + recursive-descent parser with standard precedence:
 *   +,-  <  *,/  <  unary +-  <  ^(right assoc)  <  postfix ! %  <  primary
 * Implicit multiplication ("2(3+4)", "2pi") is supported.
 */
sealed class Node {
    data class Num(val value: java.math.BigDecimal) : Node()
    data class Bin(val op: Char, val left: Node, val right: Node) : Node()
    data class Neg(val inner: Node) : Node()
    data class Factorial(val inner: Node) : Node()
    data class Percent(val inner: Node) : Node()
    data class Call(val name: String, val args: List<Node>) : Node()
}

class Parser(private val tokens: List<Token>) {
    private var pos = 0

    companion object {
        fun parse(input: String): Node = Parser(Tokenizer.tokenize(input)).parseExpression()
    }

    private fun peek(): Token? = tokens.getOrNull(pos)
    private fun next(): Token = if (pos < tokens.size) tokens[pos++] else throw MathException(MathErrorKind.INVALID_EXPRESSION)

    fun parseExpression(): Node {
        val node = parseTerm()
        var result = node
        while (true) {
            val t = peek()
            if (t is Token.Op && (t.symbol == '+' || t.symbol == '-')) {
                next()
                result = Node.Bin(t.symbol, result, parseTerm())
            } else break
        }
        return result
    }

    private fun parseTerm(): Node {
        var result = parseUnary()
        while (true) {
            val t = peek()
            if (t is Token.Op && (t.symbol == '*' || t.symbol == '/' || t.symbol == 'm')) {
                next()
                result = Node.Bin(t.symbol, result, parseUnary())
            } else if (t is Token.Num || t is Token.LParen || t is Token.Func) {
                // implicit multiplication
                result = Node.Bin('*', result, parseUnary())
            } else break
        }
        return result
    }

    private fun parseUnary(): Node {
        val t = peek()
        if (t is Token.Op && (t.symbol == '-' || t.symbol == '+')) {
            next()
            val inner = parseUnary()
            return if (t.symbol == '-') Node.Neg(inner) else inner
        }
        return parsePower()
    }

    private fun parsePower(): Node {
        val base = parsePostfix()
        val t = peek()
        if (t is Token.Op && t.symbol == '^') {
            next()
            return Node.Bin('^', base, parseUnary()) // right assoc, allows 2^-3
        }
        return base
    }

    private fun parsePostfix(): Node {
        var node = parsePrimary()
        while (true) {
            when (peek()) {
                is Token.Bang -> { next(); node = Node.Factorial(node) }
                is Token.Percent -> { next(); node = Node.Percent(node) }
                else -> return node
            }
        }
    }

    private fun parsePrimary(): Node = when (val t = next()) {
        is Token.Num -> Node.Num(t.value)
        is Token.LParen -> {
            val inner = parseExpression()
            if (peek() !is Token.RParen) throw MathException(MathErrorKind.UNBALANCED_PARENS)
            next()
            inner
        }
        is Token.Func -> {
            if (peek() !is Token.LParen) throw MathException(MathErrorKind.INVALID_EXPRESSION, t.name)
            next()
            val args = mutableListOf<Node>()
            if (peek() !is Token.RParen) {
                args += parseExpression()
                while (peek() is Token.Comma) { next(); args += parseExpression() }
            }
            if (peek() !is Token.RParen) throw MathException(MathErrorKind.UNBALANCED_PARENS)
            next()
            Node.Call(t.name, args)
        }
        is Token.Op -> throw MathException(MathErrorKind.INVALID_EXPRESSION, t.symbol.toString())
        is Token.Bang, is Token.Percent, is Token.Comma ->
            throw MathException(MathErrorKind.INVALID_EXPRESSION)
        Token.RParen -> throw MathException(MathErrorKind.UNBALANCED_PARENS)
    }
}
