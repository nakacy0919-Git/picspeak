"""Import the existing PicSpeak master and the visually matched image set."""
import json
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root.parent
master = json.loads(next((source / "source-data").glob("*.json")).read_text())
names = json.loads((source / "image-map-input.json").read_text())
# Indices refer to the reviewed contact sheet, in Library date order.
p2 = [56, 53, 52, 51, 50, 48, 47, 46, 45, 44, 43, 42, 41, 40, 37, 36, 35, 34, 33, 32, 31, 30, 29, 28, 27, 26, 25, 24, 23, 22]
plus = list(range(21, -1, -1))
out = root / "assets/images/oralquest/eiken"
out.mkdir(parents=True, exist_ok=True)
for lesson in master["lessons"]:
    grade = lesson["grade"]
    num = int(lesson["id"].split("-")[-1])
    lesson["practice_ready"] = False
    if grade == "3" and lesson.get("legacy_id"):
        lesson["practice_ready"] = True
        lesson["practice_image"] = lesson["panels"][0]["image_file"]
    elif grade in ("p2", "p2plus") and num <= len(p2 if grade == "p2" else plus):
        idx = (p2 if grade == "p2" else plus)[num - 1]
        image = Image.open(source / "source-images" / names[idx]).convert("RGB")
        image.thumbnail((1800, 1100))
        name = lesson["id"].lower() + ".webp"
        image.save(out / name, quality=87, method=6)
        lesson["practice_image"] = f"assets/images/oralquest/eiken/{name}"
        lesson["practice_ready"] = True
        lesson["practice_image_review"] = "matched by scene and topic; individual action verification pending"
        if grade == "p2":
            for i, panel in enumerate(lesson["panels"]):
                w, h = image.size
                crop = image.crop((i*w//2, 0, (i+1)*w//2, h))
                name = lesson["id"].lower() + f"_p{i+1}.webp"
                crop.save(out / name, quality=88, method=6)
                panel["image_file"] = f"assets/images/oralquest/eiken/{name}"
    # Never advertise draft lessons with missing imagery as available.
    if lesson["practice_ready"]:
        assert (root / lesson["practice_image"]).is_file()
(root / "data/oralquest_master.json").write_text(json.dumps(master, ensure_ascii=False, indent=2) + "\n")
