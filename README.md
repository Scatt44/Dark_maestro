# Dark_maestro

Dirigentas (3D) groja muzikos stotyje pagal tavo failo muziką.

## Kaip veikia
- **Garso / vaizdo failas:** failas visas išanalizuojamas iš anksto (apie 3–10 s). Būgnų smūgiai (kick / snare / hat) spaudžia padus, boso linija – kairės rankos klavišus (žemos natos), melodija – dešinės rankos klavišus (pagal natos aukštį), lėtos tembro kaitos sukioja rankenėles. Rankos atvyksta iš anksto ir paspaudžia tą akimirką, kai garsas skamba.
- **YouTube:** naršyklė neduoda prieigos prie YouTube garso, todėl sinchronizuoti neįmanoma – dirigentas tik improvizuoja pagal garsumą.
- **Kamera:** ~40° iš nugaros. Paliesk ekraną – kamera persijungia kairėn / dešinėn / tiesiai.

## Failai
- `index.html` – scena, garsas, šviesos, animacija
- `analysis.js` – muzikos analizė (FFT: būgnai, bosas, melodija, rankenėlės)
- `stage.js` – stoties išdėstymas (61 klavišas, 16 padų), rankų paskirstymas ir grojimas
- `rig.js` – skeleto / IK matematika
- `models/Conductor.glb` – dirigentas su skeletu; `models/Station.glb` – stoties korpusas (klavišai, padai ir rankenėlės sukuriami programoje)
- `sw.js`, `manifest.json`, `icon.svg` – PWA

Pirmą kartą reikia interneto (three.js iš CDN); modeliai (~13 MB) po to kešuojami.
