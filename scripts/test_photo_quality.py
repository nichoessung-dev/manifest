#!/usr/bin/env python3
"""Tests for the photo marks (scripts/photo_quality.py) and the bad photo rule of scripts/photo_hide.py, no network:
python3 scripts/test_photo_quality.py"""
import json, os, re, shutil, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import catalog_common as C   # noqa: E402
import photo_hide as H       # noqa: E402
import photo_quality as Q    # noqa: E402

SB = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/public/products/"
TAG = '<script type="application/json" id="pc-catalog">'
STAMP = "2026-11-09T22:12:01Z"


def find(i, img):
    return {"id": i, "platform": "weidian", "cat": "Tops", "brand": "Brand", "title": "Find " + i, "price": 100, "img": img}


def lab(*issues):
    return {"photo_issues": list(issues), "has_text_or_watermark": False, "is_collage": False,
            "is_clean_product_photo": not issues, "date": "2026-11-05T19:10:06Z", "model": "claude-haiku-5-5"}


def marks(finds, labels, mains=(), his=(), old=None):
    return Q.marks({p["id"]: p for p in finds}, labels, set(mains), set(his), old or {})


class SamePicture(unittest.TestCase):
    """The find still shows the picture the label saw: the mark stays."""

    def test_two_items_on_a_hanger_score(self):
        # 1 - (1 - 0.4) x (1 - 0.3) = 0.58, the navy Loro Piana coat's old mark
        self.assertEqual(marks([find("1", SB + "pc/1.webp")], {"1": lab("multiple_items", "hanger_or_rack")}), {"1": 0.58})

    def test_an_edge_cleaned_copy_keeps_every_problem(self):
        # the same picture with a cleaned edge (25 Nov 2026) still shows two items on a hanger
        finds = [find("1", SB + "pc2/1-e1.webp"), find("2", "/img/rl/2-e1.webp"), find("3", SB + "pc2/3-r2-e1.webp")]
        labels = {i: lab("multiple_items", "hanger_or_rack") for i in "123"}
        self.assertEqual(marks(finds, labels), {"1": 0.58, "2": 0.58, "3": 0.58})

    def test_a_clean_label_gets_no_mark(self):
        self.assertEqual(marks([find("1", SB + "pc/1.webp")], {"1": lab()}), {})

    def test_the_worst_photo_stops_at_point_nine(self):
        labels = {"1": lab("blurry_or_low_res", "worn_by_person", "collage_or_grid", "text_or_watermark")}
        self.assertEqual(marks([find("1", "/img/p/1.webp")], labels), {"1": 0.9})

    def test_a_label_without_a_find_is_left_out(self):
        self.assertEqual(marks([find("1", SB + "pc/1.webp")], {"9": lab("worn_by_person")}), {})


class NewPicture(unittest.TestCase):
    """The find shows another picture than the label saw: no mark."""

    def test_a_seller_photo(self):
        finds = [find("1", "/img/p2/1.webp"), find("2", "/img/p2/2-v2.webp")]
        self.assertEqual(marks(finds, {"1": lab("worn_by_person"), "2": lab("multiple_items")}), {})

    def test_a_store_photo_as_the_main(self):
        self.assertEqual(marks([find("1", SB + "store/1-0.webp")], {"1": lab("worn_by_person")}, mains={"1"}), {})

    def test_a_photo_from_the_round(self):
        # scripts/find_photos.py: a clean photo of the same product, as a cut-out (-f<n>-t1) or as it is (-f<n>-p1)
        finds = [find("1", SB + "pc2/1-f1-t1.webp"), find("2", SB + "pc2/2-f2-p1.webp")]
        self.assertEqual(marks(finds, {"1": lab("worn_by_person", "multiple_items"), "2": lab("text_or_watermark")}), {})

    def test_a_cut_out_of_a_store_photo(self):
        # the address alone cannot tell these from a cut-out of the labelled picture: the list of store mains does
        finds = [find("1", SB + "pc2/1-t1.webp"), find("2", "/img/cut/2-e1.webp"), find("3", SB + "pc2/3-e1.webp"),
                 find("4", SB + "pc2/4-r2-e1.webp")]
        labels = {i: lab("worn_by_person", "text_or_watermark") for i in "1234"}
        self.assertEqual(marks(finds, labels, mains={"1", "2", "3", "4"}), {})


class CutOutAgain(unittest.TestCase):
    """The labelled picture cut out again: the background, the cut-out damage and the cropping are gone, the rest stays."""

    def test_only_the_cut_out_problems_go(self):
        finds = [find("1", "/img/white/rl/1.webp"), find("2", SB + "pc2/2-t1.webp"), find("3", "/img/cut/3-e1.webp"),
                 find("4", "/img/white/recut/4.webp")]
        labels = {"1": lab("busy_background", "multiple_items"),   # two items stay: 0.4
                  "2": lab("cut_out_damage", "item_cropped"),      # nothing stays
                  "3": lab("busy_background", "hanger_or_rack"),   # the hanger stays: 0.3
                  "4": lab("worn_by_person", "busy_background")}   # the person stays: 0.55
        self.assertEqual(marks(finds, labels), {"1": 0.4, "3": 0.3, "4": 0.55})

    def test_an_edge_cleaned_copy_is_not_a_new_cut_out(self):
        # 1 - (1 - 0.4) x (1 - 0.35) = 0.61: cut-out damage and cropping on the same picture stay
        self.assertEqual(marks([find("1", SB + "pc2/1-e1.webp")], {"1": lab("cut_out_damage", "item_cropped")}), {"1": 0.61})


class HisFinds(unittest.TestCase):
    """The partner's finds only move up (owner, 4 Dec 2026): never a new mark, never a higher one."""

    def test_never_a_new_mark(self):
        finds = [find("1", SB + "pc/1.webp"), find("2", SB + "pc/2.webp")]
        labels = {"1": lab("worn_by_person"), "2": lab("worn_by_person")}
        self.assertEqual(marks(finds, labels, his={"1"}), {"2": 0.55})

    def test_a_mark_he_had_stays_and_never_grows(self):
        finds = [find("1", SB + "pc2/1-e1.webp"), find("2", SB + "pc2/2-e1.webp")]
        labels = {"1": lab("multiple_items", "hanger_or_rack"), "2": lab("multiple_items", "hanger_or_rack")}
        self.assertEqual(marks(finds, labels, his={"1", "2"}, old={"1": 0.58, "2": 0.4}), {"1": 0.58, "2": 0.4})

    def test_his_mark_goes_down_with_a_new_cut_out_and_away_with_a_new_picture(self):
        finds = [find("1", SB + "pc2/1-t1.webp"), find("2", "/img/p2/2-v2.webp"), find("3", SB + "store/3-0.webp")]
        labels = {"1": lab("busy_background", "multiple_items"), "2": lab("multiple_items", "hanger_or_rack"),
                  "3": lab("worn_by_person")}
        old = {"1": 0.61, "2": 0.58, "3": 0.55}
        self.assertEqual(marks(finds, labels, mains={"3"}, his={"1", "2", "3"}, old=old), {"1": 0.4})

    def test_other_finds_follow_the_label_up_and_down(self):
        finds = [find("1", SB + "pc/1.webp"), find("2", SB + "pc/2.webp")]
        labels = {"1": lab("multiple_items", "hanger_or_rack"), "2": lab("multiple_views")}
        self.assertEqual(marks(finds, labels, old={"1": 0.3, "2": 0.55}), {"1": 0.58, "2": 0.15})


class Run(unittest.TestCase):
    """The script on a small site of its own: what it reads, writes and refuses."""

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        os.makedirs(os.path.join(self.tmp, "data"))
        os.makedirs(os.path.join(self.tmp, "functions", "_lib"))
        finds = [find("11", SB + "pc2/11-e1.webp"),     # another's find, same picture: follows its label (0.58)
                 find("12", SB + "store/12-0.webp"),    # another's find with a store main: no mark any more
                 find("13", SB + "pc/13.webp"),         # his store's find with an old mark: stays (0.3)
                 find("14", SB + "pc/14.webp"),         # a swapped find without a mark: gets none
                 find("15", "/img/p2/15.webp")]         # a seller photo: no mark any more
        labels = {"11": lab("multiple_items", "hanger_or_rack"), "12": lab("worn_by_person"), "13": lab("hanger_or_rack"),
                  "14": lab("worn_by_person"), "15": lab("multiple_items")}
        self.put("index.html", "<html><body>" + TAG + json.dumps(finds, separators=(",", ":")) + "</script></body></html>")
        self.put("data/catalog_ai.json", json.dumps({"items": labels, "photos": {}, "runs": [], "updated": STAMP}))
        self.put("data/friend_finds.json", json.dumps({"_how": "", "added": "2026-12-04", "ids": ["13"], "match_only": [], "add_new": []}))
        self.put("data/link_swaps.json", json.dumps({"updated": STAMP, "swaps": {"14": ["weidian", "7000000001"]},
                                                     "price": {"14": 100}, "hide": [], "hide_of": {}}))
        self.put("functions/_lib/store_gallery.js", "// GENERATED\nexport const SG = {\"12\":[\"12-1.webp\"]};\n"
                                                    "export const SG_MAIN = new Set([\"12\"]);\n")
        old = {"11": 0.3, "12": 0.55, "13": 0.3, "15": 0.4}
        self.put("data/photo_quality.json", json.dumps({"updated": STAMP, "bad": old, "low": ["14"]}, separators=(",", ":")))
        self.put("functions/_lib/photo_quality.js", "// old\nexport const PQ = " + json.dumps(old, separators=(",", ":")) + ";\n")

    def path(self, rel):
        return os.path.join(self.tmp, *rel.split("/"))

    def put(self, rel, text):
        with open(self.path(rel), "w", encoding="utf-8") as f: f.write(text)

    def get(self, rel):
        with open(self.path(rel), encoding="utf-8") as f: return f.read()

    def test_both_files_get_the_same_new_marks(self):
        Q.main(["--root", self.tmp])
        want = {"11": 0.58, "13": 0.3}
        out = json.loads(self.get("data/photo_quality.json"))
        self.assertEqual(out["bad"], want)
        self.assertNotEqual(out["updated"], STAMP)
        self.assertEqual(out["low"], ["14"])   # scripts/find_photos.py keeps its list in the same file
        # the server module, read the way site.js imports it and scripts/discord_catalog.py parses it
        js = self.get("functions/_lib/photo_quality.js")
        self.assertEqual(json.loads(re.search(r"export const PQ = (\{.*?\});", js).group(1)), want)

    def test_a_second_run_writes_nothing(self):
        Q.main(["--root", self.tmp])
        out = json.loads(self.get("data/photo_quality.json"))
        self.put("data/photo_quality.json", json.dumps(dict(out, updated=STAMP), separators=(",", ":")))
        js = self.get("functions/_lib/photo_quality.js")
        Q.main(["--root", self.tmp])
        self.assertEqual(json.loads(self.get("data/photo_quality.json"))["updated"], STAMP)
        self.assertEqual(self.get("functions/_lib/photo_quality.js"), js)

    def test_a_dry_run_writes_nothing(self):
        before = self.get("data/photo_quality.json"), self.get("functions/_lib/photo_quality.js")
        Q.main(["--root", self.tmp, "--dry-run"])
        self.assertEqual((self.get("data/photo_quality.json"), self.get("functions/_lib/photo_quality.js")), before)

    def test_nothing_is_written_when_an_input_cannot_be_read(self):
        # his finds unknown: one could get a new mark; the store mains unknown: their old marks would come back;
        # no labels: every mark would be wiped
        for rel, text in (("data/friend_finds.json", "{not json"), ("data/link_swaps.json", None),
                          ("functions/_lib/store_gallery.js", "export const SG = {};\n"),
                          ("data/catalog_ai.json", "{}"), ("data/catalog_ai.json", None)):
            with self.subTest(missing=rel):
                self.setUp()
                before = self.get("data/photo_quality.json"), self.get("functions/_lib/photo_quality.js")
                if text is None: os.remove(self.path(rel))
                else: self.put(rel, text)
                with self.assertRaises(SystemExit) as stop:
                    Q.main(["--root", self.tmp])
                self.assertTrue(stop.exception.code)   # a message or a number, never a clean exit
                self.assertEqual((self.get("data/photo_quality.json"), self.get("functions/_lib/photo_quality.js")), before)


class StoreMains(unittest.TestCase):
    def test_reads_the_list_and_says_when_it_cannot(self):
        tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, tmp, ignore_errors=True)
        os.makedirs(os.path.join(tmp, "functions", "_lib"))
        f = os.path.join(tmp, "functions", "_lib", "store_gallery.js")
        self.assertIsNone(C.store_mains(tmp))                        # no file
        with open(f, "w", encoding="utf-8") as h: h.write("export const SG = {};\n")
        self.assertIsNone(C.store_mains(tmp))                        # a file without the list
        with open(f, "w", encoding="utf-8") as h:
            h.write("export const SG = {\"7\":[\"7-1.webp\"]};\nexport const SG_MAIN = new Set([\"7\",\"8\"]);\n")
        self.assertEqual(C.store_mains(tmp), {"7", "8"})
        with open(f, "w", encoding="utf-8") as h: h.write("export const SG = {};\nexport const SG_MAIN = new Set([]);\n")
        self.assertEqual(C.store_mains(tmp), set())                  # an empty list is a list


class HideRule(unittest.TestCase):
    """photo_hide.py decide(): a find hidden for its labelled photo comes back once it shows another picture."""

    def test_a_store_main_photo_brings_the_find_back(self):
        items = [find("1", SB + "store/1-0.webp"), find("2", SB + "pc2/2-e1.webp"), find("3", SB + "pc2/3-t1.webp")]
        labels = {"1": lab("worn_by_person"), "2": lab("worn_by_person"), "3": lab("text_or_watermark")}
        self.assertEqual(H.decide(items, labels, {"1", "3"}), {"2": ["worn_by_person"]})

    def test_a_photo_from_the_round_brings_the_find_back(self):
        items = [find("1", SB + "pc2/1-f1-p1.webp"), find("2", SB + "pc2/2-p1.webp")]
        labels = {"1": lab("packaging_or_box"), "2": lab("packaging_or_box")}
        self.assertEqual(H.decide(items, labels, set()), {"2": ["packaging_or_box"]})

    def test_a_seller_photo_brings_it_back_and_the_older_flags_still_hide(self):
        items = [find("1", "/img/p2/1.webp"), find("2", SB + "pc/2.webp"), find("3", SB + "pc/3.webp")]
        labels = {"1": lab("hand_in_photo"), "2": dict(lab(), is_collage=True), "3": lab("hanger_or_rack")}
        self.assertEqual(H.decide(items, labels, set()), {"2": ["collage_or_grid"]})


if __name__ == "__main__":
    unittest.main(verbosity=2)
