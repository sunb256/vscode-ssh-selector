import test from "node:test";
import assert from "node:assert/strict";
import {
  getRecentRemoteSshEntries,
  parseJsonMaybeTwice,
} from "../src/recentRemoteSsh";

test("parseJsonMaybeTwice parses plain JSON", () => {
  const value = parseJsonMaybeTwice('{"entries":[]}');
  assert.deepEqual(value, { entries: [] });
});

test("parseJsonMaybeTwice parses double-encoded JSON", () => {
  const value = parseJsonMaybeTwice('"{\\"entries\\":[1]}"');
  assert.deepEqual(value, { entries: [1] });
});

test("getRecentRemoteSshEntries filters only remote ssh uris", () => {
  const raw = JSON.stringify({
    entries: [
      {
        folderUri: "file:///tmp/local",
      },
      {
        folderUri: "vscode-remote://ssh-remote+devbox/home/sunb/project",
        remoteAuthority: "ssh-remote+devbox",
        label: "/home/sunb/project [SSH: devbox]",
      },
    ],
  });

  const entries = getRecentRemoteSshEntries(raw, "recent");
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.host, "devbox");
  assert.equal(entries[0]?.pathLabel, "/home/sunb/project");
});

test("getRecentRemoteSshEntries supports percent-encoded plus and dedupe", () => {
  const raw = JSON.stringify({
    entries: [
      {
        folderUri: "vscode-remote://ssh-remote%2Bstage/home/sunb/app",
      },
      {
        folderUri: "vscode-remote://ssh-remote+stage/home/sunb/app",
      },
    ],
  });

  const entries = getRecentRemoteSshEntries(raw, "recent");
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.host, "stage");
  assert.equal(
    entries[0]?.uri,
    "vscode-remote://ssh-remote+stage/home/sunb/app",
  );
});

test("getRecentRemoteSshEntries sorts alphabetically by host then path", () => {
  const raw = JSON.stringify({
    entries: [
      {
        folderUri: "vscode-remote://ssh-remote+b/path/z",
        remoteAuthority: "ssh-remote+b",
        label: "/path/z",
      },
      {
        folderUri: "vscode-remote://ssh-remote+a/path/y",
        remoteAuthority: "ssh-remote+a",
        label: "/path/y",
      },
      {
        folderUri: "vscode-remote://ssh-remote+a/path/x",
        remoteAuthority: "ssh-remote+a",
        label: "/path/x",
      },
    ],
  });

  const entries = getRecentRemoteSshEntries(raw, "alphabetical");
  assert.deepEqual(
    entries.map((e) => `${e.host}:${e.pathLabel}`),
    ["a:/path/x", "a:/path/y", "b:/path/z"],
  );
});
