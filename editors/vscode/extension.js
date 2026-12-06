// A minimal VS Code extension that runs clyde-lsp for Clean files.
// npm install; then copy (or link) this folder to ~/.vscode/extensions/clyde-lsp
// (or package it with vsce).
const vscode = require("vscode");
const { LanguageClient, TransportKind } = require("vscode-languageclient/node");

let client;

function activate(context) {
  const config = vscode.workspace.getConfiguration("clyde-lsp");
  client = new LanguageClient("clyde-lsp", "Clean (clyde-lsp)",
    { command: config.get("path"), transport: TransportKind.stdio },
    {
      documentSelector: [{ scheme: "file", language: "clean" }],
      initializationOptions: { searchPaths: config.get("searchPaths") },
    });
  client.start();
}

function deactivate() {
  return client ? client.stop() : undefined;
}

module.exports = { activate, deactivate };
