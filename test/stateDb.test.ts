import test from "node:test";
import assert from "node:assert/strict";
import initSqlJs from "sql.js";
import {
  readStateValueFromDbBuffer,
  resolveStateDbPath,
} from "../src/stateDb";

test("resolveStateDbPath returns windows path under APPDATA", () => {
  const resolved = resolveStateDbPath(
    "win32",
    { APPDATA: "C:\\Users\\sunb\\AppData\\Roaming" },
    "C:\\Users\\sunb",
  );

  assert.equal(
    resolved,
    "C:\\Users\\sunb\\AppData\\Roaming\\Code\\User\\globalStorage\\state.vscdb",
  );
});

test("resolveStateDbPath returns macOS path", () => {
  const resolved = resolveStateDbPath("darwin", {}, "/Users/sunb");
  assert.equal(
    resolved,
    "/Users/sunb/Library/Application Support/Code/User/globalStorage/state.vscdb",
  );
});

test("resolveStateDbPath returns linux path using XDG_CONFIG_HOME", () => {
  const resolved = resolveStateDbPath(
    "linux",
    { XDG_CONFIG_HOME: "/home/sunb/.xdg" },
    "/home/sunb",
  );

  assert.equal(
    resolved,
    "/home/sunb/.xdg/Code/User/globalStorage/state.vscdb",
  );
});

test("readStateValueFromDbBuffer returns row by key", async () => {
  const wasmPath = require.resolve("sql.js/dist/sql-wasm.wasm");
  const sqlJs = await initSqlJs({
    locateFile: () => wasmPath,
  });

  const db = new sqlJs.Database();
  db.run("create table ItemTable(key text primary key, value text)");
  db.run(
    "insert into ItemTable(key, value) values (?, ?)",
    [
      "history.recentlyOpenedPathsList",
      '{"entries":[{"folderUri":"vscode-remote://ssh-remote+dev/home/sunb/repo"}]}',
    ],
  );

  const buffer = db.export();
  db.close();

  const value = await readStateValueFromDbBuffer(
    sqlJs,
    buffer,
    "history.recentlyOpenedPathsList",
  );

  assert.equal(
    value,
    '{"entries":[{"folderUri":"vscode-remote://ssh-remote+dev/home/sunb/repo"}]}',
  );
});

test("readStateValueFromDbBuffer returns null when key missing", async () => {
  const wasmPath = require.resolve("sql.js/dist/sql-wasm.wasm");
  const sqlJs = await initSqlJs({
    locateFile: () => wasmPath,
  });

  const db = new sqlJs.Database();
  db.run("create table ItemTable(key text primary key, value text)");
  const buffer = db.export();
  db.close();

  const value = await readStateValueFromDbBuffer(sqlJs, buffer, "missing");
  assert.equal(value, null);
});
