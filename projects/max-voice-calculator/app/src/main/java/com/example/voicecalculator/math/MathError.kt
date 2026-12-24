package com.example.voicecalculator.math

/**
 * Deterministic error kinds produced by the math engine. Each maps to a
 * localized user-facing message; the engine never invents an answer.
 */
enum class MathErrorKind {
    DIVIDE_BY_ZERO,
    INVALID_EXPRESSION,
    DOMAIN,
    OVERFLOW,
    TOO_LARGE,
    UNBALANCED_PARENS,
    MODULO_BY_ZERO,
    FACTORIAL_INVALID
}

class MathException(val kind: MathErrorKind, val detail: String? = null) : Exception(detail ?: kind.name)
