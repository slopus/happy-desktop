TOTAL = 25 * 60
left = TOTAL
timer = None
clock = Stat(label="Time left", value="")
bar = Progress(value=1)
toggle = Button(label="Start", icon="play", variant="primary")

def draw() -> None:
    seconds = left % 60
    clock.value = str(left // 60) + ":" + ("0" if seconds < 10 else "") + str(seconds)
    bar.value = left / TOTAL
    toggle.label = "Start" if timer is None else "Pause"
    toggle.icon = "play" if timer is None else "pause"

def pause() -> None:
    global timer
    if timer is not None:
        ui.cancel(timer)
        timer = None

def step() -> None:
    global left
    left = max(0, left - 1)
    if left == 0:
        pause()
    draw()

def press() -> None:
    global timer
    if timer is not None:
        pause()
    elif left > 0:
        timer = ui.every(1, step)
    draw()

def reset() -> None:
    global left
    pause()
    left = TOTAL
    draw()

toggle.on_tap = press

def main() -> Component:
    draw()
    return Card(children=[
        clock,
        bar,
        Row(children=[toggle, Button(label="Reset", on_tap=reset)]),
    ])
