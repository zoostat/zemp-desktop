# Reading a data file

Open a file of data by a box that writes the line which reads it, or start from a dataset that comes with Zeff.

## A file of yours

Put the file in the project, in the folder `data` for instance. Then choose **Open a data file** in the **File** menu, or type `?op` on an empty line of the script. Write where the file is from the project's folder. The box writes a line such as `let wages = import("data/wages.csv")`, and the script then reads the file each time it runs.

The options in the box are those of a CSV or TSV file. The same line also reads an Excel workbook, or a Stata, Parquet, Arrow or JSON file, each known by the ending of its name. Files of SPSS and SAS are not read yet. The page of [import](help:import) has every kind of file and every option.

## A dataset that comes with Zeff

**Open a shipped dataset**, in the same menu, lists the datasets there are. It writes a line such as `let wages = dataset(wages)`. `dataset(wages).n_rows()` gives `18412`.

## A table you type

**Type in a small table** is for a few figures from a book or a board.

## Saving one

**Save a frame** writes the line that saves a dataset as a file of the project.
