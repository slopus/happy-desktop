progress = ui.get("progress", Progress)
steps = ui.get("steps", Steps)
button = ui.get("next", Button)
titles = [item["title"] for item in steps.items]
finished = len([item for item in steps.items if item["status"] == "done"])

def status(index: int) -> str:
    if index < finished:
        return "done"
    return "active" if index == finished else "pending"

def draw() -> None:
    count = len(titles)
    steps.items = [{"title": title, "status": status(i)} for i, title in enumerate(titles)]
    progress.value = finished / count
    progress.detail = str(finished) + " of " + str(count)
    if finished < count:
        button.label = "Mark done: " + titles[finished]
        return
    progress.tone = "success"
    root = ui.root
    if isinstance(root, Card):
        ready = Badge(text="Released", tone="success", icon="check")
        root.children = [ready if child.id == "next" else child for child in root.children]

def finish() -> None:
    global finished
    finished += 1
    draw()

button.action = None
button.on_tap = finish
draw()
