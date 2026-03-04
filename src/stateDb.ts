import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";

let sqlJsPromise: Promise<SqlJsStatic> | undefined;

export function resolveStateDbPath(
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
  homeDir: string,
): string {
  if (platform === "win32") {
    return path.win32.join(
      env.APPDATA ?? path.win32.join(homeDir, "AppData", "Roaming"),
      "Code",
      "User",
      "globalStorage",
      "state.vscdb",
    );
  }

  if (platform === "darwin") {
    return path.join(homeDir, "Library", "Application Support", "Code", "User", "globalStorage", "state.vscdb");
  }

  const configHome = env.XDG_CONFIG_HOME ?? path.join(homeDir, ".config");
  return path.join(configHome, "Code", "User", "globalStorage", "state.vscdb");
}

export function getStateDbPath(): string {
  return resolveStateDbPath(process.platform, process.env, os.homedir());
}

function getSqlWasmPath(extensionPath: string): string {
  return path.join(extensionPath, "node_modules", "sql.js", "dist", "sql-wasm.wasm");
}

async function getSqlJs(extensionPath: string): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    const wasmPath = getSqlWasmPath(extensionPath);
    sqlJsPromise = initSqlJs({
      locateFile: (file: string) => {
        if (file === "sql-wasm.wasm") {
          return wasmPath;
        }
        return path.join(path.dirname(wasmPath), file);
      },
    });
  }

  return sqlJsPromise;
}

export async function readStateValueFromDbBuffer(
  sqlJs: SqlJsStatic,
  dbBuffer: Uint8Array,
  key: string,
): Promise<string | null> {
  let db: Database | undefined;
  let stmt: ReturnType<Database["prepare"]> | undefined;

  try {
    db = new sqlJs.Database(dbBuffer);
    stmt = db.prepare("select value from ItemTable where key = ?");
    stmt.bind([key]);

    if (!stmt.step()) {
      return null;
    }

    const row = stmt.getAsObject() as Record<string, unknown>;
    const value = row.value;

    if (typeof value !== "string") {
      return null;
    }

    return value.trim().length > 0 ? value : null;
  } catch {
    return null;
  } finally {
    if (stmt) {
      stmt.free();
    }
    if (db) {
      db.close();
    }
  }
}

export async function readStateValue(
  key: string,
  extensionPath: string,
  dbPath = getStateDbPath(),
): Promise<string | null> {
  try {
    await fs.access(dbPath);
  } catch {
    return null;
  }

  try {
    const sqlJs = await getSqlJs(extensionPath);
    const file = await fs.readFile(dbPath);
    return readStateValueFromDbBuffer(sqlJs, file, key);
  } catch {
    return null;
  }
}
