import test from "node:test";
import assert from "node:assert/strict";
import { analyzeProfile } from "./analyzeProfile.js";

const now = Date.UTC(2026, 11, 13);
const ago = days => new Date(now - days * 86400000).toISOString();
const event = (days, type = "PushEvent") => ({ type, created_at: ago(days) });
const projects = ["JS","Go","Python","Rust"].map(language => ({
  name: language, language, description: "Example", pushed_at: ago(90)
}));
const events = [0,7,14,21].map(d => event(d)).concat(Array(10).fill(event(1,"IssuesEvent")));
const analyze = (repos, feed) => analyzeProfile(repos, feed, now);

test("full coverage caps engagement and includes the 90-day boundary", () => {
  const result = analyze(projects, events);
  assert.equal(result.score, 100);
  assert.equal(result.weight, 100);
  assert.equal(result.label, "Highly active");
});
test("empty feed differs from unavailable feed", () => {
  assert.equal(analyze(projects, []).score, 50);
  assert.equal(analyze(projects).score, 100);
  assert.equal(analyze([], []).score, 0);
  assert.equal(analyze([]).score, null);
  assert.equal(analyze(undefined, events).weight, 50);
});
test("duplicates, private activity, future events and old events do not inflate consistency", () => {
  const result = analyze([], [event(0),event(1),event(28),event(-1),{...event(8), public:false}]);
  assert.equal(result.score, 15);
});
test("filters excluded projects and skips unknown fields", () => {
  const result = analyze([{name:"demo",description:null, pushed_at:ago(91)},
    { ...projects[0], fork:true },{ ...projects[1], archived:true },{...projects[2],private:true},{}]);
  assert.equal(result.weight, 40);
  assert.equal(result.score, 0);
  assert.match(result.categories[3].tip,/demo/);
});
test("weighted arithmetic and distinct primary languages", () => {
  const result = analyze([projects[0], {...projects[0],description:" "}], [event(1),event(7),event(2,"IssueCommentEvent")]);
  assert.deepEqual(result.categories.map(c => c.value), [50,100,13,50,25]);
  assert.equal(result.score, 53);
});
test("a truncated event page counts only represented periods", () => {
  const result = analyze([],Array(100).fill(event(7)));
  assert.equal(result.weeks,2);
  assert.equal(result.categories[0].value,50);
});
