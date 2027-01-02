# Boxes and their codes

Every method in the menus opens a small box that writes one statement of Zeff, and each has a code of two letters.

## Filling one

The variables are in a list inside the box. Press a name and it goes into the outlined place, and the next empty place is then outlined. A name that a place cannot take is greyed. Options that are seldom wanted are under **More options**.

![The box of a linear regression. At its left are the variables. The outcome and the terms are filled, and at the foot is the statement as it will be written.](a-box)

The statement stands at the foot as you build it, and the engine checks it each time it changes. What the engine says of it stands over the foot.

- **Insert** writes the statement into the script and leaves it there.
- **Run** writes it and runs it.
- <kbd>Esc</kbd> closes the box and leaves the script as it was.

## By its code

The code stands at the right of each item in the menus. On an empty line of a script, type `?` and the two letters, as `?lg` for a regression or `?tt` for a t test. The box opens, and what it writes takes the place of what you typed.

## In a call you are writing

Type `?` inside the brackets of a call, as `staff.t_test(productivity, ?)`. The box of that function opens, filled from what you have written. It changes that call and nothing else.

## On a result

In **Output**, **Change** on a result opens the box of its statement again. **Run** then rewrites the line where it stands, and runs the script.

## After a fit

The methods under **After a fit**, in **Model**, want a model that the script has made. The box lists the models by their names, and one of a kind the method cannot take is greyed.
