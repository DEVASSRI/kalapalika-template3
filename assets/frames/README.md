# Scroll story frames (template2)

Export each of the 11 clips as its own numbered image sequence:

    desktop/clip01/0001.webp, 0002.webp ...   (16:9)
    mobile/clip01/0001.webp ...               (9:16)

Then in `js/config.js` set each clip's `count`, and `DEH_STORY.enabled = true`.
The illustrated placeholder scenes switch off automatically.
About 30 frames per clip keeps the page light on mobile data.
