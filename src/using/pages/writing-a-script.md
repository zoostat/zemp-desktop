# Writing and running a script

Write in Code with the engine beside you, run all of it or from one line on, and stop a run that is too long.

## As you write

A list of what may stand at the cursor opens as you type, and <kbd>↵</kbd> or <kbd>Tab</kbd> takes the one marked. While the cursor is inside a call, its usage stands at the foot of the script. A mistake is underlined a moment after you stop typing. Rest the pointer on a word for what it is, or press <kbd>F1</kbd> on it for its page in Help.

Every script is read from the top. Try this one in a new project:

- `let w = dataset(wages)` reads a dataset that comes with Zeff.
- `let old = w.where(age > 40)` keeps some of its rows under a new name.
- `old.n_rows()` gives `4299`.

## Running

Three buttons stand over the script, and the same three are in the **Script** menu.

- **Run all** runs the whole script. So do <kbd>⌘↵</kbd> and <kbd>⌘⇧↵</kbd>.
- **Run from cursor** runs the statement at the cursor and every one after it, with what they need from above.
- **Check** looks the script over and runs nothing.

A script in which the engine finds a mistake before it starts is not run, and **Output** says what was found.

## Ending a run

While a run goes, the foot of the window says what it is doing. **Cancel** ends it before its next step, and what came before is shown. **Stop** ends the engine at once, also in the middle of a long step. Nothing that run wrote is then kept, and the engine starts again at the next run.

## One line more

The line at the foot of **Data**, **Output** and **Code** runs a statement after the script. If it runs, it becomes the script's last line. If it fails, the script is as it was, and the line stays there for you to put right. **History** lists the lines you typed.
