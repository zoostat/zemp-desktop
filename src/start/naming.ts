// The name of a new project, as its field writes what is typed (release 0.1, step 4c). A
// project is named as the engine's command line names one: in lowercase letters and digits,
// with `_` or `-` between words. Where a name is not written so, the command advises writing
// it "in lowercase with `_` or `-` between words", and says how: each space an underscore,
// each capital of the English alphabet its small letter. The field does that as the reader
// types, so that the name seen is the name the project is given. Whether what then stands in
// the field is a name is the core's to say (`src-tauri/core/src/making.rs`), where the same
// writing is kept; `tests/kept/zeff-names.json`, read from the command line itself, holds the
// two to one another.

/** A space, as the engine reads one: the white space of Unicode. */
const SPACE = /^[\t-\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]$/u;

/** What is typed, written the way the engine advises. It is as long as what was typed. */
export function tidied(typed: string): string {
  return [...typed]
    .map((letter) =>
      SPACE.test(letter) ? "_" : letter >= "A" && letter <= "Z" ? letter.toLowerCase() : letter,
    )
    .join("");
}

/**
 * Write what stands in a field the way the engine advises, and leave the caret where it was:
 * the writing changes no letter's place. Nothing is touched while a letter is still being put
 * together, as an accent is from two keys. What the field then holds is given back.
 */
export function tidy(field: HTMLInputElement, composing: boolean): string {
  if (composing) return field.value;
  const written = tidied(field.value);
  if (written !== field.value) {
    const [from, to, way] = [field.selectionStart, field.selectionEnd, field.selectionDirection];
    field.value = written;
    if (from !== null && to !== null) field.setSelectionRange(from, to, way ?? "none");
  }
  return written;
}
