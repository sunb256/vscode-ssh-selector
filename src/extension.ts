import * as vscode from "vscode";
import { getRecentRemoteSshEntries, type SortOrder } from "./recentRemoteSsh";
import { readStateValue } from "./stateDb";

const HISTORY_KEY = "history.recentlyOpenedPathsList";
const COMMAND_ID = "vscodeSshSelector.pickRecentRemoteSsh";
const SETTINGS_NAMESPACE = "vscodeSshSelector";

async function pickRecentRemoteSshDestination(
  context: vscode.ExtensionContext,
): Promise<void> {
  const rawHistory = await readStateValue(HISTORY_KEY, context.extensionPath);
  if (!rawHistory) {
    void vscode.window.showInformationMessage(
      "No VS Code recent history database entry was found.",
    );
    return;
  }

  const sortOrder = vscode.workspace
    .getConfiguration(SETTINGS_NAMESPACE)
    .get<SortOrder>("sortOrder", "recent");

  const destinations = getRecentRemoteSshEntries(rawHistory, sortOrder);
  if (destinations.length === 0) {
    void vscode.window.showInformationMessage(
      "No recent Remote SSH folders were found.",
    );
    return;
  }

  const picked = await vscode.window.showQuickPick(
    destinations.map((entry) => ({
      label: entry.host || "(unknown-host)",
      description: entry.pathLabel,
      entry,
    })),
    {
      title: "Select Remote SSH Destination",
      placeHolder: "host path>",
      matchOnDescription: true,
      matchOnDetail: false,
      ignoreFocusOut: false,
    },
  );

  if (!picked) {
    return;
  }

  try {
    const uri = vscode.Uri.parse(picked.entry.uri);
    await vscode.commands.executeCommand("vscode.openFolder", uri, false);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    void vscode.window.showErrorMessage(
      `Failed to open selected destination: ${message}`,
    );
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand(COMMAND_ID, () => {
    void pickRecentRemoteSshDestination(context);
  });

  context.subscriptions.push(disposable);
}

export function deactivate(): void {
  // Nothing to dispose explicitly.
}
