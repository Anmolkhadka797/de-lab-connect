# Browser edition — engine design

## Pipeline

```mermaid
flowchart LR
  E[Boolean expression] --> L[Lexer]
  L --> P[Recursive-descent parser]
  P --> A[Abstract syntax tree]
  A --> N[Layered netlist]
  N --> G[Signal propagation and gate diagram]
  A --> T[Truth table]
  S[Input switches / selected row] --> G
  S --> A
```

The lexer recognizes single-letter inputs, binary constants, parentheses, keywords, and symbolic operators. Consecutive letters that are not a recognized keyword become individual variables, preserving Boolean notation such as `ABC`. Operators expressed as words must be separated by whitespace or parentheses.

## Grammar (informal EBNF)

```ebnf
expression = [ output-label, "=" ], disjunction ;
disjunction = exclusive, { ("OR" | "NOR"), exclusive } ;
exclusive = conjunction, { ("XOR" | "XNOR"), conjunction } ;
conjunction = unary, { ("AND" | "NAND" | implicit-AND), unary } ;
unary = "NOT", unary | primary, { postfix-NOT } ;
primary = variable | "0" | "1" | "(", disjunction, ")" ;
output-label = letter ;
variable = letter ;
```

Symbol aliases are normalized by the lexer. Binary loops implement left associativity; recursively parsed negation and parenthesized sub-expressions establish precedence. An expression such as `A NAND B NAND C` is evaluated as `(A NAND B) NAND C`.

## Evaluation and netlist

The parser builds a tree containing variable, constant, and gate nodes. Evaluation uses recursive gate operations on strict 0/1 inputs. The netlist traverses the tree in postorder. Repeated variable references are mapped to a single input node, while each operator occurrence becomes a gate node. Edges record target ports, and gate layers use one plus maximum input layer. Signal propagation walks the resulting topologically ordered nodes in one pass. The viewport illustrates live edge values and gate values; the truth table evaluates every input assignment independently.

Layer positions are deterministic: inputs are spaced vertically, then each layer is ordered by the mean input positions with spacing constraints. Orthogonal wires connect ports and may cross for more complex expressions; crossings are not electrical junctions. The netlist is the authority for connections. There is no Boolean minimization or routing optimization.

## Limits and complexity

- 200 characters, 100 tokens, 8 variables, 32 gates, 20 gate layers of depth.
- Lexing/parsing are linear in expression length; tree evaluation and netlist propagation are linear in tree/node count.
- For `n` distinct inputs and a tree with `m` nodes, the truth table requires `O(2^n * m)` evaluation work and `O(2^n * n)` row storage, hence the explicit eight-input limit.
- SVG diagrams fit by default with scroll and zoom for larger circuits. Color is supplemented by explicit value labels.
- All inputs and exports remain in the browser; no backend, analytics, external fonts, or accounts.

## File formats

JSON circuit files carry `format: "de-lab-connect"`, `version: 1`, `expression` and an `inputs` object of single-letter variables with numeric 0/1 values. Unrecognized/malformed JSON is rejected, as are invalid expressions. Plain text files can contain an expression. CSV export lists sorted inputs and the output name, with rows in ascending binary input order.

## Verification

The engine tests compare both AST evaluation and the independent netlist propagation path against direct logic reference functions across 300 exhaustive input combinations; additional tests cover individual gates, syntax, invalid input, limits, graph bounds, shared variables and CSV. Browser tests exercise interactive behavior and document layout. The desktop binary was archived separately and is not covered by web edition automated tests.
