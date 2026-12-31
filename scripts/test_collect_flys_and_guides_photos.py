#!/usr/bin/env python3
"""Regression check for numbered step photos inside nested Divi rows."""

import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).with_name("collect-flys-and-guides-photos.py")
spec = importlib.util.spec_from_file_location("collector", SCRIPT)
collector = importlib.util.module_from_spec(spec)
spec.loader.exec_module(collector)


class TutorialRowsTest(unittest.TestCase):
    def test_trailing_unnumbered_photos_are_separate_rows(self):
        page = collector.TutorialRows()
        page.feed('''
            <div class="et_pb_row">
              <div class="et_pb_row"><img src="/wp-content/uploads/step-6.jpg"><h3>Step 6</h3></div>
              <div class="et_pb_row"><img src="/wp-content/uploads/step-7.jpg"><h3>Step 7</h3></div>
              <div class="et_pb_row"><img src="/wp-content/uploads/extra-1.jpg"></div>
              <div class="et_pb_row"><img src="/wp-content/uploads/extra-2.jpg"></div>
            </div>
        ''')
        step_rows = [row for row in page.rows
                     if any(collector.STEP.match(heading) for heading in row["headings"])]
        self.assertEqual([row["headings"] for row in step_rows], [["Step 6"], ["Step 7"]])
        self.assertEqual(
            collector.photo_in_row(step_rows[-1], "https://flysandguides.com/tutorial/"),
            "https://flysandguides.com/wp-content/uploads/step-7.jpg",
        )

    def test_broken_final_image_falls_back_to_last_working_step(self):
        page = collector.TutorialRows()
        page.feed('''
            <div class="et_pb_row">
              <div class="et_pb_row"><img src="/wp-content/uploads/step-13.jpg"><h3>Step 13</h3></div>
              <div class="et_pb_row"><img src="/wp-content/uploads/step-14.jpg"><h3>Step 14</h3></div>
              <div class="et_pb_row"><h3>Step 15</h3></div>
            </div>
        ''')
        with patch.object(collector, "image_loads", side_effect=lambda url, _: "step-14" not in url):
            photo, label, error = collector.last_step_photo(
                page, "https://flysandguides.com/tutorial/", None
            )
        self.assertEqual(photo, "https://flysandguides.com/wp-content/uploads/step-13.jpg")
        self.assertEqual(label, "last photographed tying step")
        self.assertIsNone(error)


if __name__ == "__main__":
    unittest.main()
