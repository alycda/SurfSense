"""Uploads that are already text: the worker reads them off disk, not through Docling."""

# Typst is indexed as its markup: compiling it would bring back the compiler
# the file-agent proposal refused for its size.
TEXT_SUFFIXES = frozenset({".md", ".markdown", ".txt", ".text", ".typ"})
