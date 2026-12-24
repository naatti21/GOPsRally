import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {build} from "../build.mjs";
test("index.html is the current build and loads nothing from outside",()=>{
  const page=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.equal(page,build(),"run node ride-or-tide/build.mjs");
  assert.doesNotMatch(page.replace(/data:[^)"]+/g,""),/https?:\/\/|<script src|<link /);
});
