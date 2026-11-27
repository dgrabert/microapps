import { assertEquals } from "@std/assert";
import config from "./deno.json" with { type: "json" };
import { MicroApp, SDK_VERSION, SDK_VERSION_TUPLE } from "./index.ts";

Deno.test("versao do runtime deriva do deno.json", () => {
  assertEquals(SDK_VERSION, config.version);
  assertEquals(SDK_VERSION_TUPLE, config.version.split(".").map(Number));
  assertEquals(MicroApp.__version__, SDK_VERSION_TUPLE);
});
