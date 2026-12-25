---
title: "Get around the shell"
week: 1
module: shell-basics
voice: zoya
---

## Talking to a machine with no buttons

On a customer's server there is usually no desktop and nothing to click. You get a blinking cursor. That's the shell, and you type what you want.

A command is a name, then sometimes flags and arguments.

## Where am I?

Two questions come first. `pwd` prints the folder you're in. `ls` lists what's inside it.

`cd reports` walks into a folder. `..` means the folder above. A path that starts with `/` is a full address; any other path starts from where you stand.

## Make things

`mkdir` creates a folder. `touch` creates an empty file.

`echo` repeats what you give it, and `>` sends that into a file. `cat` prints the file back:

```bash
echo "Daily report" > report.txt
cat report.txt
```

Output: `Daily report`

A single `>` replaces the whole file. `>>` adds to the end. I've wiped a file by typing one arrow instead of two.

## Find the line you need

`grep payment tickets.csv` prints only the lines containing that word.

## Join commands with a pipe

Picture a pipe from one tool to the next. `|` sends the output of the left command into the right one. `wc -l` counts lines, so this counts the matches:

```bash
cat tickets.csv | grep high | wc -l
```

It prints one number. Without `-l`, `wc` gives you three: lines, words and bytes.

## Notes the shell remembers

`export TEAM=ops` stores a value for this session, and `$TEAM` reads it back. `$HOME` is one the system sets for you.

## About this practice shell

It's simulated. It cannot touch your computer, your network or real processes, and it only knows the practice commands. The same ideas work in a real terminal.

## On the job

Before I change anything on a customer's machine, I run `pwd`. Being in the wrong folder is an expensive way to learn that.
