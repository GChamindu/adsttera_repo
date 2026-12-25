import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BUNDLED_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "purple-gallery-data");

function isReadOnlyEnv(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

export function readDataJson<T>(filename: string, fallback: T): T {
  const tmpFile = path.join(TMP_DATA_DIR, filename);
  if (fs.existsSync(tmpFile)) {
    try {
      return JSON.parse(fs.readFileSync(tmpFile, "utf-8")) as T;
    } catch {
      // fall through to bundled
    }
  }

  const bundledFile = path.join(BUNDLED_DATA_DIR, filename);
  if (fs.existsSync(bundledFile)) {
    try {
      return JSON.parse(fs.readFileSync(bundledFile, "utf-8")) as T;
    } catch {
      return fallback;
    }
  }

  return fallback;
}

export function writeDataJson(filename: string, value: unknown): void {
  const serialized = JSON.stringify(value, null, 2);

  if (!isReadOnlyEnv()) {
    try {
      if (!fs.existsSync(BUNDLED_DATA_DIR)) {
        fs.mkdirSync(BUNDLED_DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(path.join(BUNDLED_DATA_DIR, filename), serialized);
      return;
    } catch {
      // fall back to /tmp if bundled dir is read-only
    }
  }

  try {
    if (!fs.existsSync(TMP_DATA_DIR)) {
      fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(path.join(TMP_DATA_DIR, filename), serialized);
  } catch {
    // non-fatal on serverless
  }
}

