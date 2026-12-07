/**
 * A picture that is already decoded when its element mounts, as a row scrolled
 * back into view is, shows at once; one still on its way fades in when it
 * lands (`data-arrived`), and one that fails leaves its tile's placeholder.
 */
export function mediaPictureHeld(image: HTMLImageElement | null): void {
    if (image?.complete && image.naturalWidth > 0) image.dataset.arrived = "held";
}
export function mediaPictureArrived(event: { currentTarget: HTMLImageElement }): void {
    if (event.currentTarget.dataset.arrived === undefined) event.currentTarget.dataset.arrived = "";
}
