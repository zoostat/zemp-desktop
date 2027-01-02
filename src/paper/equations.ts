// The sixteen ready-made equations of Paper (release 0.1, step 11b; #443, Paper; #437, point 5
// of the first decision, whose sixteen formulas are Desktop's alone). Each is written as Zemp
// Lite's pieces of notation write theirs (`$lite/paper/math/pieces.ts`): a mean has a line over
// it, an estimate a hat, vectors and matrices are bold, operators upright. A conditioning bar is
// `mid(|)`, which Typst spaces as a relation.
//
// The build of the Paper module sets each with the Typst the app carries
// (`tools/build-paper.mjs`), and stops where Typst says anything of one. This file imports
// nothing, so that the build can read it as it is.

/** A ready-made equation. */
export interface Equation {
  /** Its name, as it stands in the gallery. */
  name: string;
  /** The Typst it writes, on one line, between the `$` signs. */
  writes: string;
}

const XX = "(bold(X)^top bold(X))^(-1)";

export const EQUATIONS: readonly Equation[] = [
  { name: "Linear model", writes: "y_i = beta_0 + beta_1 x_i + epsilon_i" },
  { name: "In matrices", writes: "bold(y) = bold(X) bold(beta) + bold(epsilon)" },
  { name: "Least squares", writes: `hat(bold(beta)) = ${XX} bold(X)^top bold(y)` },
  {
    name: "Its variance",
    writes: `op("Var")(hat(bold(beta)) mid(|) bold(X)) = sigma^2 ${XX}`,
  },
  {
    // With the factor n / (n - k): what Zeff's `se: robust` computes (HC1).
    name: "Robust variance",
    writes: `hat(op("Var"))(hat(bold(beta))) = frac(n, n - k) ${XX} (sum_(i = 1)^n hat(epsilon)_i^2 bold(x)_i bold(x)_i^top) ${XX}`,
  },
  {
    name: "Logit",
    writes: "Pr(y_i = 1 mid(|) bold(x)_i) = frac(1, 1 + e^(-bold(x)_i^top bold(beta)))",
  },
  { name: "Probit", writes: "Pr(y_i = 1 mid(|) bold(x)_i) = Phi(bold(x)_i^top bold(beta))" },
  {
    name: "Normal density",
    writes: "f(x) = frac(1, sigma sqrt(2 pi)) exp(-frac((x - mu)^2, 2 sigma^2))",
  },
  {
    name: "Mean and variance",
    writes:
      "overline(x) = frac(1, n) sum_(i = 1)^n x_i, quad s^2 = frac(1, n - 1) sum_(i = 1)^n (x_i - overline(x))^2",
  },
  { name: "t statistic", writes: "t = frac(overline(x) - mu_0, s \\/ sqrt(n))" },
  {
    name: "Confidence interval",
    writes: 'hat(beta) plus.minus t_(n - k, 1 - alpha \\/ 2) op("se")(hat(beta))',
  },
  {
    name: "Likelihood",
    writes:
      "L(theta) = product_(i = 1)^n f(x_i mid(|) theta), quad ell(theta) = sum_(i = 1)^n log f(x_i mid(|) theta)",
  },
  { name: "Bayes' rule", writes: "Pr(A mid(|) B) = frac(Pr(B mid(|) A) Pr(A), Pr(B))" },
  {
    name: "R squared",
    writes: "R^2 = 1 - frac(sum_(i = 1)^n (y_i - hat(y)_i)^2, sum_(i = 1)^n (y_i - overline(y))^2)",
  },
  {
    name: "Two-stage least squares",
    writes:
      'hat(bold(beta))_"2SLS" = (bold(X)^top bold(P)_Z bold(X))^(-1) bold(X)^top bold(P)_Z bold(y), quad bold(P)_Z = bold(Z) (bold(Z)^top bold(Z))^(-1) bold(Z)^top',
  },
  {
    name: "Two-way fixed effects",
    writes: "y_(i t) = alpha_i + lambda_t + beta x_(i t) + epsilon_(i t)",
  },
];

/** What a picture of one sets: it is set apart, on lines of its own. */
export const wanted = (): { apart: true; text: string }[] =>
  EQUATIONS.map(({ writes }) => ({ apart: true, text: writes }));
