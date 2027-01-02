# The engine of a project

A project names the version of Zeff it runs on, and runs on no other, so that its results stay what they were.

## Which one

The version stands in the project's `zeff.toml`, in the line that begins with `zeff =`. The version in the app is named at the right of the foot of the window.

## When the two differ

A line under the menus then says so. The project can be read and edited, but it does not run. **Move to** and the app's version, beside that line, writes the version into `zeff.toml` and changes nothing else. Then run the scripts and compare the results with those you had. A new version may print a table in another way, and the notes of each release of Zeff say what changed.

To keep the results as they were, leave the project as it is and run it with the version of Zeff it names.

## When the engine ends

The engine is a program of its own beside the window. If it ends in the middle of a run, the window says so, loses nothing you typed, and starts it again at the next run. **Output** offers **Report a problem** where the fault is the engine's. The report is shown to you whole, for you to save. Nothing is sent.
