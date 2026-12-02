"""Register the visually reviewed new story strips in the existing master."""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "new-oral-images"
MAPPING = {"OQ-2-001":"A Library Delivery Story Ends.png","OQ-2-002":"Accessibility Journey: Hope, Help, and Obstacles.png","OQ-2-003":"Supporting Local Farmers Triptych.png","OQ-2-004":"Reusable Container Cafeteria Story.png","OQ-2-005":"School Festival Planning Mix-Up.png","OQ-2-006":"Community Kitchen, Big Hearts.png","OQ-2-007":"Building Confidence on the Court.png","OQ-2-008":"Office Walking Challenge Story.png","OQ-2-009":"Town Concert: From Joy to Quiet.png","OQ-2-010":"Neighborhood Help Board Journey.png","OQ-2-011":"Teaching Digital Skills and Online Safety.png","OQ-2-012":"Outdated Accessible Tourist Map.png","OQ-2-013":"From Proposal to Blocked Bike Lane.png","OQ-2-014":"Rainy-Day Play Space Journey.png","OQ-2-015":"Flexible Hours, Missing Messages.png","OQ-2-016":"Unfair Chore App Discovery.png","OQ-2-017":"Local Art Exhibition Journey.png","OQ-2-018":"Park Plan to Near-Miss Lesson.png","OQ-2-019":"Pet Adoption Event: A Three-Panel Story.png","OQ-2-020":"Science Kit Lending Program Journey.png","OQ-2-021":"Community Garden: From Hope to Harvest.png","OQ-2-022":"Bakery Training, Growing Pains.png","OQ-2-023":"Water Safety Classes: Growing Demand.png","OQ-2-024":"Weekend Rail Pass Crowds.png","OQ-2-025":"Museum Stories: Audio and Access.png","OQ-2-026":"School Refill Station Journey.png","OQ-2-027":"International Buddy Program Journey.png","OQ-2-028":"Emergency Board, Community Updates.png","OQ-2-029":"Local Farm Lunch: A Three-Panel Story.png","OQ-2-030":"Reusable Bags: Beach Cleanup to Dilemma.png","OQ-P2PLUS-023":"Ren’s Journey to Swim Like Them.png","OQ-P2PLUS-024":"Wrong Train, Right Adventure.png","OQ-P2PLUS-025":"Museum Sketches, Shared Discoveries.png","OQ-P2PLUS-026":"My Reusable Cup Mishap.png","OQ-P2PLUS-027":"School Exchange: From Planning to Video Call.png","OQ-P2PLUS-028":"Emergency Bag Check: Ready Together.png","OQ-P2PLUS-029":"Strawberry Harvest to Homemade Jam.png","OQ-P2PLUS-030":"Beach Cleanup, Tide’s Surprise.png","OQ-P1-001":"Library Volunteers: Hope and Strain.png","OQ-P1-002":"Community Bus: A Journey Together.png","OQ-P1-003":"From Waste to Community Care.png","OQ-P1-004":"From Discarded to Restored: A Repair Journey.png","OQ-P1-005":"From Suggestion Box to New Rules.png","OQ-P1-006":"From Loneliness to Community Meals.png","OQ-P1-007":"Inclusive Sports: From Concern to Teamwork.png","OQ-P1-008":"Workplace Wellness, Four-Panel Journey.png","OQ-P1-009":"From Festival Dreams to Morning Complaints.png","OQ-P1-010":"Neighbors Building a Support Network.png","OQ-P1-011":"From Confusion to Digital Success.png","OQ-P1-012":"From Crowds to Community Concerns.png","OQ-P1-013":"From Close Calls to Protected Lanes.png","OQ-P1-014":"Cooling Spaces, Changing Hours.png","OQ-P1-015":"Flexible Work, Happier Families.png","OQ-P1-016":"Care Needs Change Over Time.png","OQ-P1-017":"From Free Exhibition to Artist Meeting.png","OQ-P1-018":"Park Renewal, Community Concerns.png","OQ-P1-019":"Shelter Adoption Program Journey.png","OQ-P1-020":"From Science Struggles to Shared Success.png","OQ-P1-021":"From Vacant Lot to Community Garden.png","OQ-P1-022":"From Eager Trainee to Skilled Worker.png","OQ-P1-023":"Summer Water Safety Lessons.png","OQ-P1-024":"Rural Railway Revival Manga||||.png","OQ-P1-025":"From Gallery to Digital Rights.png","OQ-P1-026":"From Plastic Waste to Accessible Refills.png","OQ-P1-027":"Bridging Dreams Beyond Barriers.png","OQ-P1-028":"Accessible Disaster Communication Drill.png","OQ-P1-029":"Farming, Fair Prices, and School Lunches.png","OQ-P1-030":"From Beach Waste to Community Action.png"}

master = json.loads((ROOT / "data/oralquest_master.json").read_text())
for lesson in master["lessons"]:
    if lesson["id"] not in MAPPING:
        continue
    source = SOURCE / MAPPING[lesson["id"]]
    image = Image.open(source).convert("RGB")
    image.thumbnail((2000, 1200))
    path = "assets/images/oralquest/eiken/" + lesson["id"].lower() + ".webp"
    image.save(ROOT / path, quality=82, method=5)
    lesson["practice_image"] = path
    lesson["practice_ready"] = True
    lesson["practice_image_review"] = "Matched by scene sequence and topic in contact sheet."
    lesson["practice_image_width"], lesson["practice_image_height"] = image.size

(ROOT / "data/oralquest_master.json").write_text(json.dumps(master, ensure_ascii=False, indent=2) + "\n")
