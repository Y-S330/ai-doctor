"""
Charts for the project report and the presentation, made from the saved results (no retraining):

    cd ml-model
    venv\\Scripts\\python pipeline\\charts.py

Reads reports/benchmark.json (made by benchmark.py) and model/model_info.json (made by train.py), and writes
three PNG files to reports/charts/. Run it again after retraining, so the charts always match the model.
"""
import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # draw to files only, no window
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "reports" / "charts"

# Colours: the first three slots of a colour-blind-checked palette, plus grey for "the other models".
BLUE, ORANGE, GREY = "#257de0", "#f47230", "#c4c4c4"
TEXT, TEXT_2, GRID = "#191919", "#666666", "#e6e6e6"

plt.rcParams.update({
    "font.size": 11, "text.color": TEXT, "axes.labelcolor": TEXT_2, "xtick.color": TEXT_2, "ytick.color": TEXT_2,
    "axes.edgecolor": GRID, "axes.spines.top": False, "axes.spines.right": False, "figure.dpi": 150,
})


def pct(value):
    return f"{value * 100:.1f}%"


def model_comparison(benchmark):
    """Two small panels: top-1 accuracy (higher is better) and calibration error (lower is better)."""
    rows = sorted(benchmark, key=lambda r: r["top1"])
    names = [r["model"] for r in rows]
    colours = [BLUE if r["model"].startswith("Bernoulli") else GREY for r in rows]

    fig, (left, right) = plt.subplots(1, 2, figsize=(11, 3.8), sharey=True)
    for ax, key, title, fmt in (
        (left, "top1", "Top-1 accuracy (higher is better)", pct),
        (right, "ece", "Calibration error (lower is better)", lambda v: f"{v:.3f}"),
    ):
        values = [r[key] for r in rows]
        ax.barh(names, values, color=colours, height=0.55)
        for y, v in enumerate(values):
            ax.text(v, y, "  " + fmt(v), va="center", fontsize=10, color=TEXT)
        ax.set_title(title, loc="left", fontsize=12, color=TEXT)
        ax.set_xlim(0, 1.12 if key == "top1" else max(values) * 1.25)
        ax.xaxis.grid(True, color=GRID)
        ax.set_axisbelow(True)
        ax.tick_params(axis="y", length=0)
    # Bars start at 0 so the lengths are honest: the accuracy gaps between models really are small.
    left.set_xticks([0, 0.25, 0.5, 0.75, 1], ["0%", "25%", "50%", "75%", "100%"])
    right.set_xticks([0, 0.05, 0.1, 0.15, 0.2])  # fewer ticks, so the numbers do not crowd
    fig.suptitle("Five models on the validation split: Naive Bayes (blue) is as accurate and the best calibrated",
                 x=0.01, ha="left", fontsize=13, color=TEXT)
    fig.tight_layout()
    fig.savefig(OUT / "model_comparison.png", facecolor="white")
    plt.close(fig)


def accuracy_by_symptoms(test):
    """Top-1 and top-3 accuracy on the untouched test split by how many symptoms were entered."""
    order = ["1 symptom", "2 symptoms", "3 symptoms", "4 symptoms", "5 symptoms", "all symptoms"]
    by_input = {r["input"]: r for r in test}
    labels = ["1", "2", "3", "4", "5", "all"]
    x = range(len(order))

    fig, ax = plt.subplots(figsize=(8, 4.2))
    for key, colour, name in (("top3", ORANGE, "Right answer in the top 3"), ("top1", BLUE, "Right answer first")):
        values = [by_input[i][key] * 100 for i in order]
        ax.plot(x, values, color=colour, linewidth=2, marker="o", markersize=8, label=name)
        ax.annotate(f"{values[-1]:.0f}%", (len(order) - 1, values[-1]), xytext=(8, 0),
                    textcoords="offset points", va="center", color=TEXT, fontsize=10)
        ax.annotate(f"{values[0]:.0f}%", (0, values[0]), xytext=(10, -12),
                    textcoords="offset points", va="center", ha="left", color=TEXT, fontsize=10)
    ax.set_xticks(list(x), labels)
    ax.set_xlabel("Symptoms entered")
    ax.set_ylim(0, 105)
    ax.set_yticks([0, 25, 50, 75, 100], ["0%", "25%", "50%", "75%", "100%"])
    ax.yaxis.grid(True, color=GRID)
    ax.set_axisbelow(True)
    ax.legend(frameon=False, loc="lower right")
    ax.set_title("More symptoms, clearer answer (test split, 144 conditions)", loc="left", fontsize=13)
    fig.tight_layout()
    fig.savefig(OUT / "accuracy_by_symptoms.png", facecolor="white")
    plt.close(fig)


def confidence_levels(bands):
    """For each confidence level: how often the top guess / the top 3 contain the right answer."""
    names = {"high": "High", "medium": "Medium", "low": "Low"}
    labels = [f"{names[b['band']]}\n({b['share'] * 100:.0f}% of cases)" for b in bands]
    x = range(len(bands))
    width = 0.36

    fig, ax = plt.subplots(figsize=(8, 4.2))
    for offset, key, colour, name in ((-width / 2, "top1", BLUE, "Right answer first"),
                                      (width / 2, "top3", ORANGE, "Right answer in the top 3")):
        values = [b[key] * 100 for b in bands]
        bars = ax.bar([i + offset for i in x], values, width=width - 0.03, color=colour, label=name)
        ax.bar_label(bars, labels=[f"{v:.0f}%" for v in values], padding=3, fontsize=10, color=TEXT)
    ax.set_xticks(list(x), labels)
    ax.set_ylim(0, 110)
    ax.set_yticks([0, 25, 50, 75, 100], ["0%", "25%", "50%", "75%", "100%"])
    ax.yaxis.grid(True, color=GRID)
    ax.set_axisbelow(True)
    ax.legend(frameon=False, loc="upper right")
    ax.set_title("Confidence level shown to the user vs how often it is right\n"
                 "(typical input; on 'low' the app does not name a condition)", loc="left", fontsize=12)
    fig.tight_layout()
    fig.savefig(OUT / "confidence_levels.png", facecolor="white")
    plt.close(fig)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    benchmark = json.loads((ROOT / "reports" / "benchmark.json").read_text(encoding="utf-8"))
    info = json.loads((ROOT / "model" / "model_info.json").read_text(encoding="utf-8"))
    model_comparison(benchmark)
    accuracy_by_symptoms(info["test"])
    confidence_levels(info["bands_on_test"])
    print("charts written to", OUT)


if __name__ == "__main__":
    main()
