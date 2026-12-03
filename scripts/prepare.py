from pathlib import Path
import shutil
import cairosvg
root=Path(__file__).resolve().parents[1]
for n in (192,512):
    cairosvg.svg2png(url=str(root/'icon.svg'),write_to=str(root/f'icon-{n}.png'),output_width=n,output_height=n)
assets=root/'android/app/src/main/assets'
assets.mkdir(parents=True,exist_ok=True)
for name in ('index.html','game.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'):
    shutil.copy2(root/name,assets/name)
draw=root/'android/app/src/main/res/drawable-nodpi'
draw.mkdir(parents=True,exist_ok=True)
shutil.copy2(root/'icon-512.png',draw/'ic_launcher.png')
