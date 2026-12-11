// Return end minus start in metres, including a negative change on descent.
function changeFrom(start, end) {
  // Write your calculation.
}

document.querySelector("#run").addEventListener("click", () => {
  const end = Number(document.querySelector("#value").value);
  const change = changeFrom(120, end);
  document.querySelector("#result").textContent = change === undefined ? "" : change + " m";
});
