import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseAboutData, type AboutData } from "../domain/about-data";

// Written by scripts/generate-about-data.mjs before dev and build.
const ABOUT_DATA_FILE = path.join(".generated", "about.json");

export async function readAboutData(): Promise<AboutData | null> {
  try {
    return parseAboutData(await readFile(path.join(process.cwd(), ABOUT_DATA_FILE), "utf8"));
  } catch {
    return null;
  }
}
