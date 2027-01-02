// The types of the arguments of the 86 methods' functions, each read by eye (release 0.1,
// step 13b): every type the engine writes for an argument of a function that has a two-letter
// code, with the words it allows written out by hand, so that the rule of `arguments.ts` is
// held to a reading that was not made by the rule. The tests hold the list both ways: each
// entry is read as written here, and the engine carried writes these types and no other for
// those functions, so a type that a later engine brings is read by eye before it is trusted.

/** Types that allow no word: a value of the type, or of one of the types, is written. */
export const NO_WORDS: string[] = [
  "Var",
  "Vars",
  "Var | Expr",
  "Var | Vars",
  "Var | Str",
  "Var | Float",
  "Var | Formula",
  "Frame",
  "Bool",
  "Str",
  "Str | Int",
  "Str | Mapping<Int, Str>",
  "Float",
  "Float | List",
  "Int",
  "List",
  "List<Str>",
  "List<Float>",
  "List<Float> | Column<Float>",
  "List<Vars>",
  "List<Result>",
  // Of the functions that write code (step 25).
  "Any",
  "Code",
  "Int | Float",
  "List | Column",
  "List | Str | Column | Mapping",
  "Fn(Any) -> Bool",
  "Fn(Any, Any) -> Any",
  "List<Bool | Int | Float | Str | Date | DateTime>",
  "Record",
  "Mapping",
  "Dag",
  "Date | DateTime",
  "Distribution",
  "Formula",
  "Terms",
  "Term<Bool>",
  "Instruments",
  "Type",
  "Column",
  "Column | List",
  "Column<Bool>",
  "Column<Int> | Column<Float>",
  "Result",
  "Result | Var",
  "Result | List<Result>",
  "Table | Result | Plot | Record",
  "RegFit | GlmFit",
  "RegFit | IvFit | GlmFit",
  "IvFit",
  "GlmFit",
  "Fn(Any) -> Any",
];

/** Definitions, written `name = value` in a call: they allow no word either. */
export const DEFINITIONS: string[] = [
  "name = Var",
  "name = List | Column",
  "name = Bool | Int | Float | Str | Date | DateTime",
  "name = Column | Bool | Int | Float | Str | Date | DateTime",
];

/** Types that allow their words and nothing else, with the words. */
export const WORDS_ONLY: [type: string, words: string[]][] = [
  ["frequency | analytic | sampling", ["frequency", "analytic", "sampling"]],
  ["two_sided | less | greater", ["two_sided", "less", "greater"]],
  ["classical | robust | hc2 | hc3", ["classical", "robust", "hc2", "hc3"]],
  [
    "holm | bonferroni | hochberg | hommel | bh | by | sidak | none",
    ["holm", "bonferroni", "hochberg", "hommel", "bh", "by", "sidak", "none"],
  ],
  ["right | left", ["right", "left"]],
  ["treatment | sum | helmert | poly", ["treatment", "sum", "helmert", "poly"]],
  ["mean | sum | n_missing", ["mean", "sum", "n_missing"]],
  ["left | inner | full | semi | anti", ["left", "inner", "full", "semi", "anti"]],
  ["one_to_one | many_to_one | one_to_many", ["one_to_one", "many_to_one", "one_to_many"]],
  ["row | col | total", ["row", "col", "total"]],
  ["pearson | spearman | kendall", ["pearson", "spearman", "kendall"]],
  ["pairwise | listwise", ["pairwise", "listwise"]],
  ["feldt | duhachek", ["feldt", "duhachek"]],
  ["d | g", ["d", "g"]],
  ["eta | omega | omega_f | epsilon", ["eta", "omega", "omega_f", "epsilon"]],
  ["wilson | wald | exact", ["wilson", "wald", "exact"]],
  ["chi2 | exact", ["chi2", "exact"]],
  ["f | levene | bartlett", ["f", "levene", "bartlett"]],
  ["median | mean", ["median", "mean"]],
  ["binomial", ["binomial"]],
  ["logit | probit", ["logit", "probit"]],
  ["ame | mem", ["ame", "mem"]],
  ["response | link", ["response", "link"]],
  [
    "all | fitted | qq | scale_location | histogram | binned",
    ["all", "fitted", "qq", "scale_location", "histogram", "binned"],
  ],
  ["response | pearson | deviance | working", ["response", "pearson", "deviance", "working"]],
  ["roc | pr", ["roc", "pr"]],
  ["minimal | all", ["minimal", "all"]],
  ["down | right", ["down", "right"]],
  ["count | density | fraction | percent", ["count", "density", "fraction", "percent"]],
  [
    "gaussian | epanechnikov | rectangular | triangular | biweight | cosine",
    ["gaussian", "epanechnikov", "rectangular", "triangular", "biweight", "cosine"],
  ],
  ["none | linear", ["none", "linear"]],
  ["text | bibtex | ris", ["text", "bibtex", "ris"]],
];

/** Types that allow words beside a value of a type, with the words. */
export const WORDS_BESIDE: [type: string, words: string[]][] = [
  ["Int | sturges | scott | fd", ["sturges", "scott", "fd"]],
  ["keep | snake | List<Str>", ["keep", "snake"]],
  ["one_column | two_column | slide | List<Float>", ["one_column", "two_column", "slide"]],
];

/** Lists whose members are words: the argument allows no word itself, and the list these. */
export const LISTS_OF_WORDS: [type: string, words: string[]][] = [
  ["List<n | missing | mean | sd | min | max>", ["n", "missing", "mean", "sd", "min", "max"]],
  [
    "List<n_obs | r_squared | r_squared_within | aic | bic>",
    ["n_obs", "r_squared", "r_squared_within", "aic", "bic"],
  ],
];

/** Every type of the list, once. */
export const READ_BY_EYE: string[] = [
  ...NO_WORDS,
  ...DEFINITIONS,
  ...WORDS_ONLY.map(([type]) => type),
  ...WORDS_BESIDE.map(([type]) => type),
  ...LISTS_OF_WORDS.map(([type]) => type),
];
