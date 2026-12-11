"""Standalone desktop Riemann-sum lab, using Python's Tk interface."""
from __future__ import annotations

from fractions import Fraction
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

from ebbifold.labs.riemann import calculate_riemann_sum, evaluate_function
from ebbifold.labs.riemann_svg import chart_svg




class RiemannLab(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("ebbifold — Approximating areas")
        self.geometry("900x820")
        self.function = tk.StringVar(value="square")
        self.method = tk.StringVar(value="left")
        self.count = tk.IntVar(value=4)
        self.rectangle = tk.IntVar(value=1)
        self.prediction = tk.StringVar(value="")
        self.details = tk.StringVar()
        self.answer = tk.StringVar(value="Choose a prediction before revealing the result.")
        frame = ttk.Frame(self, padding=12)
        frame.pack(fill="both", expand=True)
        ttk.Label(frame, text="Approximating areas", font=("TkDefaultFont", 20, "bold")).pack(anchor="w")
        controls = ttk.Frame(frame)
        controls.pack(fill="x", pady=8)
        for label, variable, values in (("Function", self.function, ("square", "decreasing-line")), ("Sample", self.method, ("left", "right", "midpoint"))):
            ttk.Label(controls, text=label).pack(side="left", padx=4)
            ttk.Combobox(controls, textvariable=variable, values=values, state="readonly", width=16).pack(side="left")
        ttk.Label(controls, text="Rectangles").pack(side="left", padx=4)
        ttk.Spinbox(controls, from_=1, to=100, textvariable=self.count, width=5).pack(side="left")
        ttk.Label(controls, text="Inspect #").pack(side="left", padx=4)
        ttk.Spinbox(controls, from_=1, to=100, textvariable=self.rectangle, width=5).pack(side="left")
        ttk.Button(controls, text="Update", command=self.update_experiment).pack(side="left", padx=8)
        self.canvas = tk.Canvas(frame, width=800, height=370, background="white", highlightthickness=0)
        self.canvas.pack(fill="x")
        self.canvas.bind("<Button-1>", self.select_rectangle)
        ttk.Label(frame, textvariable=self.details, wraplength=850).pack(anchor="w", pady=8)
        ttk.Button(frame, text="Export SVG trace", command=self.export).pack(anchor="w")
        prediction = ttk.Frame(frame)
        prediction.pack(fill="x", pady=12)
        ttk.Label(prediction, text="Predict:").pack(side="left")
        ttk.Combobox(prediction, textvariable=self.prediction, values=("under", "over", "equal", "unsure"), state="readonly", width=12).pack(side="left", padx=8)
        ttk.Button(prediction, text="Reveal estimate and error", command=self.reveal).pack(side="left")
        ttk.Label(frame, textvariable=self.answer, wraplength=850, justify="left").pack(anchor="w")
        self.table = ttk.Treeview(frame, columns=("n", "estimate", "error"), show="headings", height=7)
        for key, title in (("n", "n"), ("estimate", "Estimate"), ("error", "Absolute error")):
            self.table.heading(key, text=title)
        self.table.pack(fill="x", pady=10)
        ttk.Label(frame, text="AI connections are conceptual analogies; official course alignment is unknown.", wraplength=850).pack(anchor="w")
        self.update_experiment()

    def update_experiment(self):
        try:
            count = self.count.get()
            # The control labels cells 1..n. Geometry stores them from zero.
            selected = self.rectangle.get() - 1
            result = calculate_riemann_sum(self.function.get(), (0, 1), count, self.method.get())
            if not 0 <= selected < count:
                raise ValueError("Choose a rectangle between 1 and n.")
        except (ValueError, tk.TclError) as error:
            messagebox.showerror("Invalid experiment", str(error), parent=self)
            return
        self.result, self.selected = result, selected
        self.prediction.set("")
        self.answer.set("Choose a prediction before revealing the result.")
        self.table.delete(*self.table.get_children())
        self.draw()

    def draw(self):
        self.canvas.delete("all")
        self.canvas.create_line(50, 30, 50, 330, 750, 330, fill="#334155")
        # Geometry is also shared by the details and SVG. Canvas y increases
        # downward, so each top edge is the baseline minus its pixel height.
        for item in self.result.rectangles:
            x = 50 + float(item.left) * 700
            width = float(item.width) * 700
            height = float(item.height) * 300
            self.canvas.create_rectangle(x, 330-height, x+width, 330, fill="#e69538" if item.index == self.selected else "#9bc4ea", outline="#334155")
        points = []
        for i in range(101):
            x = i / 100
            y = float(evaluate_function(self.result.function_id, Fraction(i, 100)))
            points.extend((50+x*700, 330-y*300))
        self.canvas.create_line(*points, fill="#173f79", width=3)
        item = self.result.rectangles[self.selected]
        self.details.set(f"Rectangle {self.selected+1}: interval [{float(item.left):.4f}, {float(item.right):.4f}]; width {float(item.width):.4f}; sample {float(item.sample_point):.4f}; height {float(item.height):.4f}; area {float(item.area):.4f}.")

    def select_rectangle(self, event):
        if 50 <= event.x <= 750 and 30 <= event.y <= 330:
            # A click on the extreme right boundary belongs to the final cell.
            self.selected = min(int((event.x-50)/700*self.result.partition_count), self.result.partition_count-1)
            self.rectangle.set(self.selected+1)
            self.draw()

    def reveal(self):
        prediction = self.prediction.get()
        if not prediction:
            messagebox.showinfo("Prediction", "Choose a prediction first.", parent=self)
            return
        result = self.result
        if result.signed_error == 0:
            actual = "equal"
        elif result.signed_error > 0:
            actual = "over"
        else:
            actual = "under"
        feedback = "Your prediction was correct." if prediction == actual else f"The estimate is {actual}."
        self.answer.set(f"{feedback}  Estimate: {float(result.estimate):.4f}; exact: {result.exact_area}; signed error: {float(result.signed_error):.4f}; absolute error: {float(result.absolute_error):.4f}.")
        self.table.delete(*self.table.get_children())
        for n in (1, 2, 4, 8, 16, 32, 64):
            item = calculate_riemann_sum(result.function_id, (0, 1), n, result.method)
            self.table.insert("", "end", values=(n, f"{float(item.estimate):.4f}", f"{float(item.absolute_error):.4f}"))

    def export(self):
        path = filedialog.asksaveasfilename(parent=self, defaultextension=".svg", filetypes=[("SVG", "*.svg")])
        if path:
            try:
                from pathlib import Path
                Path(path).write_text(chart_svg(self.result, self.selected), encoding="utf-8")
            except OSError as error:
                messagebox.showerror("Export failed", str(error), parent=self)


def main():
    RiemannLab().mainloop()


if __name__ == "__main__":
    main()
