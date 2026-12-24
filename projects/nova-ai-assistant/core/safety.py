import ast
import operator

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}

def calculate(expression):
    if len(expression) > 100:
        raise ValueError("Выражение слишком длинное")
    def walk(node, depth=0):
        if depth > 16:
            raise ValueError("Слишком сложное выражение")
        if isinstance(node, ast.Expression):
            return walk(node.body, depth+1)
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            return node.value
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            n = walk(node.operand, depth+1)
            return n if isinstance(node.op, ast.UAdd) else -n
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            a, b = walk(node.left, depth+1), walk(node.right, depth+1)
            result = OPS[type(node.op)](a, b)
            if abs(result) > 1e15:
                raise ValueError("Слишком большое число")
            return result
        raise ValueError("Недопустимое выражение")
    return walk(ast.parse(expression, mode="eval"))
