import { expect, test } from "@playwright/test";
import { START } from "../../demo/address";
import { begin, change, redo, undo, type Design } from "../../demo/history";

const first: Design = { ...START, set: {}, upload: {} };
const titled = (title: string): Design => ({ ...first, set: { "words.title": title } });

test("one drag or one burst of typing is one step back, and a pause starts another", () => {
  let h = begin(first);
  h = change(h, titled("A"), 0, "words.title");
  h = change(h, titled("Ab"), 300, "words.title");
  h = change(h, titled("Abc"), 1200, "words.title");
  h = change(h, titled("Abc d"), 5000, "words.title");
  expect(h.past).toHaveLength(2);
  h = undo(h);
  expect(h.now).toEqual(titled("Abc"));
  h = undo(h);
  expect(h.now).toEqual(first);
  expect(undo(h)).toBe(h);
  h = redo(redo(h));
  expect(h.now).toEqual(titled("Abc d"));
  expect(redo(h)).toBe(h);
});

test("a new change after going back drops what was undone, and joins nothing", () => {
  let h = change(change(begin(first), titled("A"), 0, "words.title"), titled("Ab"), 100, "words.title");
  h = change(undo(h), titled("B"), 200, "words.title");
  expect(h.next).toEqual([]);
  expect(h.past).toEqual([first]);
  expect(undo(h).now).toEqual(first);
});

test("setting something to what it already is adds no step, and the steps kept have a limit", () => {
  let h = begin(first);
  expect(change(h, { ...first, set: {} }, 0)).toBe(h);
  for (let i = 0; i < 500; i++) h = change(h, titled(String(i)), i);
  expect(h.past).toHaveLength(200);
  expect(h.past[199]).toEqual(titled("498"));
});
