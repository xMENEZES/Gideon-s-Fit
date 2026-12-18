import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Barreira contra XSS (M-03 da revisão de segurança de 18/12/2026): a CSP mantém 'unsafe-inline'
  // por decisão (risco aceito, veja docs/dev/seguranca-csp.md), então HTML vindo de fora não pode
  // entrar na página por estes caminhos. Exceção só com decisão consciente e comentário no código.
  {
    rules: {
      "react/no-danger": "error",
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: "Risco de XSS: use textContent ou React (docs/dev/seguranca-csp.md)." },
        { property: "outerHTML", message: "Risco de XSS: use textContent ou React (docs/dev/seguranca-csp.md)." },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
          message: "Risco de XSS: use React (docs/dev/seguranca-csp.md).",
        },
        {
          selector: "CallExpression[callee.object.name='document'][callee.property.name=/^write(ln)?$/]",
          message: "Risco de XSS: document.write (docs/dev/seguranca-csp.md).",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
