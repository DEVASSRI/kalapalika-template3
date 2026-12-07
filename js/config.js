/* =========================================================
   Site settings. Fill these in when you have them.
   Every value wrapped in {{ }} is a placeholder.
   ========================================================= */
window.DEH_CONFIG = {
  whatsappNumber: "{{whatsapp_number}}",   // digits with country code, e.g. 91XXXXXXXXXX
  instagramHandle: "{{instagram_handle}}",
  instagramUrl: "https://instagram.com/{{instagram_handle}}",
  email: "{{email}}",
  checkoutEnabled: false,                  // set true once a payment provider is wired in js/main.js
  notifyEndpoint: "",                      // form service URL for body butter launch alerts
};

/* =========================================================
   Scroll story: 11 clips, A to L.
   Export each clip as its own numbered image sequence:
     assets/frames/desktop/clip01/0001.webp ... (16:9)
     assets/frames/mobile/clip01/0001.webp  ... (9:16)
   Set `count` to the number of frames in each clip, then enabled: true.

   `vh` is how much scrolling each clip gets. Ingredient clips
   (2, 4, 5, 7, 9) are longer so each ingredient arrives deliberately;
   camera moves (3, 6, 8, 10, 11) are shorter.
   `overlap` blends the last frames of one clip into the first frames
   of the next so hands and the bowl never snap.
   ========================================================= */
window.DEH_STORY = {
  enabled: false,
  overlap: 5,
  ext: "webp",
  digits: 4,
  clips: [
    { id: "clip01", from: "A", to: "B", vh: 70,  count: 30, label: "Artisan walks to the table" },
    { id: "clip02", from: "B", to: "C", vh: 120, count: 30, label: "Olive oil poured into the bowl" },
    { id: "clip03", from: "C", to: "D", vh: 60,  count: 30, label: "Camera rises above the bowl" },
    { id: "clip04", from: "D", to: "E", vh: 120, count: 30, label: "Raw honey from the dipper" },
    { id: "clip05", from: "E", to: "F", vh: 120, count: 30, label: "Rolled oats from the wooden spoon" },
    { id: "clip06", from: "F", to: "G", vh: 90,  count: 30, label: "Honey wash, beeswax goes in" },
    { id: "clip07", from: "G", to: "H", vh: 120, count: 30, label: "Stirring by hand" },
    { id: "clip08", from: "H", to: "I", vh: 80,  count: 30, label: "A creamy, oat speckled batter" },
    { id: "clip09", from: "I", to: "J", vh: 130, count: 30, label: "Poured into oval and rectangular molds" },
    { id: "clip10", from: "J", to: "K", vh: 70,  count: 30, label: "Set bars on the table" },
    { id: "clip11", from: "K", to: "L", vh: 60,  count: 30, label: "Stamped with the DEH mark" },
  ],
  endHoldVh: 60,
};
