# Acronym Check

An Obsidian plugin that checks the acronyms in a note. It is meant for essays, reports, papers and dissertations, where each acronym should be written in full the first time.

It lists acronyms that are:

- **never explained:** `The RCT showed…` with no full term anywhere in the note
- **used before they are explained:** the full term comes later
- **explained but used only once:** the acronym may not be needed

Click an acronym to jump to it.

## How to use it

1. Open a note in editing view.
2. Open the command palette and run **Acronym Check: Check acronyms in this note**.

Both ways of explaining an acronym are recognised: `randomised controlled trial (RCT)` and `RCT (randomised controlled trial)`.

In the settings you can list acronyms that need no explanation, such as UK or PDF.

## What it skips

Properties, code, maths, comments, tags, citation keys, link addresses, Roman numerals and lines written fully in capitals.

The check follows the order of letters, so unusual acronyms can be missed. Terms such as mRNA, which start with a small letter, are not checked.

## Privacy

The plugin works offline. It does not send, store or change the text of your notes.

## Credits

Full terms are matched with the method described by Schwartz and Hearst (2003), "A simple algorithm for identifying abbreviation definitions in biomedical text".

Written by Jonathan Naylor at [The Academic Papers UK](https://www.theacademicpapers.co.uk/), with AI help. MIT licence.
