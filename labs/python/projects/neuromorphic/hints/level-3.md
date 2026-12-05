# Level 3 — spikes are events, not dynamics

The continuous membrane equation never spikes on its own — the spike is a
modelling convention layered on top: when v reaches threshold, record the
time and reset v. Simulate in a loop: update, check, maybe reset, append.
Before implementing, predict: with constant current above threshold, are
inter-spike intervals constant or irregular? Why?
