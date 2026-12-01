import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SWIPE_THRESHOLD_PX, swipeStep, wrapIndex } from "../src/lib/gallery.ts";
import { buildShareUrl } from "../src/lib/share.ts";

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), "utf8");
const detail = read("src/app/imovel/[id]/PropertyDetailsClient.tsx");
const galleryCss = read("src/theme/variants/gallery.css");

describe("property gallery helpers", () => {
  it("wraps photo indexes in both directions", () => {
    assert.equal(wrapIndex(0, 72), 0);
    assert.equal(wrapIndex(72, 72), 0);
    assert.equal(wrapIndex(-1, 72), 71);
    assert.equal(wrapIndex(73, 72), 1);
    assert.equal(wrapIndex(5, 0), 0);
  });

  it("turns horizontal swipes into steps and ignores taps and vertical scrolls", () => {
    assert.equal(swipeStep(-SWIPE_THRESHOLD_PX, 0), 1, "swipe left = next photo");
    assert.equal(swipeStep(SWIPE_THRESHOLD_PX + 20, 5), -1, "swipe right = previous photo");
    assert.equal(swipeStep(-10, 0), 0, "a tap is not a swipe");
    assert.equal(swipeStep(-60, 120), 0, "a vertical page scroll is not a swipe");
    assert.equal(swipeStep(-60, 60), 0, "a diagonal drag is not a swipe");
  });
});

describe("share link", () => {
  it("copies the clean property URL without query string or hash", () => {
    assert.equal(
      buildShareUrl({ origin: "https://nilvaimoveis.com", pathname: "/imovel/casa-centro" }),
      "https://nilvaimoveis.com/imovel/casa-centro",
    );
  });
});

describe("property detail gallery contract", () => {
  it("renders a thumbnail for every photo instead of the first four", () => {
    assert.doesNotMatch(detail, /photos\.slice\(0,\s*4\)/);
    assert.match(detail, /photos\.map\(\(photo, index\)/);
    assert.match(detail, /detail-gallery-thumb--active/);
    assert.match(detail, /loading="lazy"/);
  });

  it("supports swipe and shows a photo counter on the main image", () => {
    assert.match(detail, /onTouchStart=\{handleTouchStart\}/);
    assert.match(detail, /onTouchEnd=\{handleTouchEnd\}/);
    assert.match(detail, /detail-gallery-counter/);
    assert.match(detail, /\{activeIndex \+ 1\} \/ \{photos\.length\}/);
  });

  it("keeps the arrows visible on touch screens and hides them only for hover pointers", () => {
    assert.doesNotMatch(detail, /opacity-0 group-hover:opacity-100/);
    assert.match(galleryCss, /@media \(hover: hover\) and \(pointer: fine\)/);
    assert.match(galleryCss, /\.detail-gallery-thumbs \{[^}]*overflow-x: auto/);
  });

  it("offers a labelled share button that copies the link", () => {
    assert.match(detail, /detail-share-button--overlay/);
    assert.match(detail, /detail-share-button--panel/);
    assert.match(detail, /"Compartilhar"/);
    assert.match(detail, /copyText\(url\)/);
    assert.match(detail, /Link copiado!/);
  });
});
