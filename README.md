# DE Lab Connect — Boolean Logic Circuit Simulator

[![Web edition tests](https://github.com/Anmolkhadka797/de-lab-connect/actions/workflows/ci.yml/badge.svg)](https://github.com/Anmolkhadka797/de-lab-connect/actions/workflows/ci.yml)

DE Lab Connect is an educational circuit simulator for exploring how Boolean expressions become logic gates. Enter an expression, build its circuit, toggle inputs, and verify the result against a generated truth table.

- **[Launch the interactive browser edition](https://anmolkhadka797.github.io/de-lab-connect/)** — no account, installation, backend, or paid services needed.
- **[Download the original macOS app (v1.3)](https://github.com/Anmolkhadka797/de-lab-connect/releases/tag/mac-v1.3)** — Apple silicon, macOS 13 or later; see compatibility notes below.

![DE Lab Connect browser workbench showing live logic gates, input switches and truth-table verification](docs/screenshots/workbench-desktop.png)

[View the verified mobile layout](docs/screenshots/workbench-mobile.png)

## Editions

| Edition | Implementation | Availability |
| --- | --- | --- |
| Original desktop v1.3 | Swift, SwiftUI, AppKit; native macOS application | Preserved original application bundle in GitHub Releases |
| Browser edition v2.0 | JavaScript ES modules, HTML, CSS, SVG gate rendering | Source in `web/`, live via GitHub Pages |

The native application originated as a digital-electronics educational project. The browser edition is a **new implementation of the same project concept**, not recovered Swift source or a byte-for-byte port of the earlier portable edition. The original native editable source is not currently included. Web edition verification below applies only to this repository's browser implementation.

## Browser workbench

- Recursive-descent parsing of Boolean expressions (single-letter variables, constants, optional output labels, implicit AND, symbolic or word operators).
- AND, OR, NOT, XOR, NAND, NOR, and XNOR logic gates, drawn automatically from an abstract syntax tree.
- Shared variable inputs and real-time signal propagation; green signals represent 1 and gray signals represent 0.
- Full truth table (up to eight distinct variables and 256 rows); click or keyboard-select a row to apply those inputs.
- Zoomable diagram, six sample circuits, JSON circuit save/open, and CSV truth-table export.
- Invalid expression feedback while preserving the last valid circuit. Responsive layout and labeled keyboard-accessible controls.

### Example

Enter `Y = (A AND B) OR NOT C`. With all inputs at 0, the inverter drives the output high. Set C to 1 and the output turns off; setting both A and B to 1 turns it back on.

| Gate | Example syntax |
| --- | --- |
| NOT | `NOT A`, `!A`, `A'` |
| AND | `A AND B`, `AB`, `A*B`, `A & B` |
| OR | `A OR B`, `A+B`, `A \| B` |
| XOR | `A XOR B`, `A^B` |
| NAND / NOR / XNOR | `A NAND B`, `A NOR B`, `A XNOR B` |

Operators at the same precedence associate from left to right. The order is parentheses, NOT, AND/NAND, XOR/XNOR, OR/NOR. Spelled-out operators must be separated by spaces. See [engine design](docs/ENGINE.md) for grammar, complexity, and limitations.

## Run the browser edition locally

```bash
git clone https://github.com/Anmolkhadka797/de-lab-connect.git
cd de-lab-connect
python3 -m http.server 8765 --bind 127.0.0.1 --directory web
```

Open <http://127.0.0.1:8765>. The runtime has no external dependencies and makes no API requests; the local HTTP server is only needed to serve the ES modules. You can use it without an internet connection once the repository is downloaded.

### Test

Requires Node.js 22 and (for browser tests) Python 3.

```bash
npm ci
npm test
npx playwright install chromium
npm run test:e2e
```

The engine suite contains 30 tests. Seven expressions are compared against independently written Boolean references for **300 input combinations**; netlist output is also checked against the evaluated expression. Browser scenarios test interaction, parsing errors, import/export, diagram zoom, and mobile sizing. GitHub Actions run both suites and publish the static browser edition.

## Original macOS release

The archived original **DE Lab Connect.app** is an ARM64 application bundle (version 1.3, build 4). The release preserves the original executable. The bundle's ad-hoc code signature was validated locally after re-packaging, and the executable was compared byte-for-byte with the installed original. It is **not notarized or Developer ID signed**; macOS may restrict downloaded applications. Use the browser edition if you prefer not to run an unnotarized application. Intel Macs are not supported. No full cross-version macOS compatibility testing has been performed.

The download's SHA-256 checksum is in the release notes. Verify with `shasum -a 256 DE-Lab-Connect-v1.3-macOS-arm64.zip`.

## Project layout

```text
web/               Browser application and dependency-free simulation engine
  logic.mjs        Lexer, parser, evaluator, netlist and truth-table generation
  diagram.mjs      Gate symbol geometry and layered layout
  app.mjs          Interactive workbench, file handling and signal updates
  index.html       Semantic page structure
  style.css        Responsive workbench design
tests/             Engine and browser tests
docs/              Design notes and screenshots
.github/workflows/ CI and GitHub Pages deployment
```

## Scope

This is a combinational logic teaching tool, not a hardware timing simulator, circuit synthesis optimizer, or EDA replacement. It shows zero-delay binary signals and logical truth tables; it does not model transients, propagation delays, sequential circuits, physical pinouts, electrical characteristics, or hazards. Complex expressions may produce crossing wires, so inspect the diagram and use the truth table to validate behavior.
