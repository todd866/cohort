// Return the smallest whole crate count for these nonnegative tubes and positive capacity.
function cratesFor(count, capacity) {
  // Your calculation goes here.
}

// Native form validation checks the fields before the submit event reaches this handler.
document.querySelector("#packing").addEventListener("submit", event => {
  event.preventDefault();
  const count = document.querySelector("#count").valueAsNumber;
  const capacity = document.querySelector("#capacity").valueAsNumber;
  document.querySelector("#result").textContent = cratesFor(count, capacity) ?? "";
});
