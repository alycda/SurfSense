import marimo

__generated_with = "0.9.14"
app = marimo.App(width="medium")


@app.cell
def __():
    import marimo as mo
    return (mo,)


@app.cell(hide_code=True)
def __(mo):
    mo.md(
        r"""
        # Exploring

        Some **notes**.
        """
    )
    return


@app.cell
def total(values):
    total = sum(values)
    if total > 10:
        print("big")
    return (total,)


if __name__ == "__main__":
    app.run()
