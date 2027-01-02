# Projects and their folders

A project is a folder on your computer with a zeff.toml in it. Each open project has a window of its own.

## Making one

**New project**, in the start window and in the **File** menu, asks for a name and a place. The place is the folder `Zeff` of your documents unless you choose another. A name has small letters, digits, and `_` or `-` between words. The new project has the file `zeff.toml`, the script `scripts/main.zeff` and an empty folder `data`.

## Opening one

**Open folder** opens a project you have. The start window lists the projects opened last, the latest first. A folder with no `zeff.toml` is not a project, and nothing is written in it.

A project is open in one window at a time. Asked for again, its window comes forward.

## Its files

The list at the left of **Code** has the folders first and then the files. Press a file to show it. Scripts, settings and notes are edited where they are shown. Any other file that is text is there to be read.

There is no Save. What you type is written a moment after you pause, and the bar over the file says `saved`, `saving` or `not saved`.

## When another program changes a file

A project is a folder, so another editor, or a service that copies files between computers, may write in it. A file that changed is shown as it now is. If you had typed in it meanwhile, nothing is written over, and the window asks. **Keep what was typed** saves your text over the other. **Show the changed file** shows the other, and Undo brings yours back.
