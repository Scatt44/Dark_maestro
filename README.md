# Dark_maestro

Dirigentas (3D) valdo muzikos stotį pagal grojamą garsą. Abi rankos spaudo padus, klavišus ir sukioja rankenėles.

## Failai
- `index.html` – programa (scena, garsas, šviesos, animacija)
- `rig.js` – skeleto / IK matematika (be three.js)
- `stage.js` – kaip ir kur rankos spaudžia, kūno slinkimas ir palinkimas
- `models/Conductor.glb` – dirigentas su skeletu (22 kaulai: nugara, galva, rankos su riešo sukimu, pirštai)
- `models/Station.glb` – stotis su kauluotais padais, klavišais ir rankenėlėmis (80 kaulų)
- `sw.js`, `manifest.json`, `icon.svg` – PWA

Reikia interneto pirmą kartą (three.js iš CDN); modeliai (~14 MB) po pirmo atidarymo kešuojami.
