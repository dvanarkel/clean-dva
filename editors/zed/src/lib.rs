//! Zed extension for Clean (IDE-123).
//!
//! The grammar and queries give highlighting, the outline and brackets;
//! this code only finds the tools of a Clean installation:
//!
//! - clyde-lsp, the language server: the `lsp.clyde-lsp.binary.path`
//!   setting, else `clyde-lsp` on the PATH, else `$CLEAN_HOME/bin/clyde-lsp`.
//! - clean_dap.py, the debug adapter, run by python3:
//!   `$CLEAN_HOME/lib/debug/clean_dap.py`, else next to the clyde-lsp found
//!   above (`../lib/debug/clean_dap.py`). The adapter path setting of Zed's
//!   debugger, when given, wins.
//!
//! CLEAN_HOME comes from the worktree's shell environment, so starting Zed
//! from a shell where it is set, or setting it in a .envrc, both work.

use std::path::Path;
use zed_extension_api::{
    self as zed, settings::LspSettings, DebugAdapterBinary, DebugConfig, DebugRequest,
    DebugScenario, DebugTaskDefinition, LanguageServerId, StartDebuggingRequestArguments,
    StartDebuggingRequestArgumentsRequest, Worktree,
};

const SERVER: &str = "clyde-lsp";
const ADAPTER: &str = "clean";

struct CleanExtension;

fn env_var(worktree: &Worktree, name: &str) -> Option<String> {
    worktree
        .shell_env()
        .into_iter()
        .find(|(k, _)| k == name)
        .map(|(_, v)| v)
        .filter(|v| !v.is_empty())
}

fn exe(name: &str) -> String {
    match zed::current_platform().0 {
        zed::Os::Windows => format!("{name}.exe"),
        _ => name.to_string(),
    }
}

fn join(dir: &str, rest: &str) -> String {
    Path::new(dir).join(rest).to_string_lossy().into_owned()
}

impl CleanExtension {
    fn server_path(&self, worktree: &Worktree) -> Option<String> {
        if let Ok(s) = LspSettings::for_worktree(SERVER, worktree) {
            if let Some(path) = s.binary.and_then(|b| b.path) {
                return Some(path);
            }
        }
        if let Some(path) = worktree.which(SERVER) {
            return Some(path);
        }
        env_var(worktree, "CLEAN_HOME").map(|home| join(&home, &format!("bin/{}", exe(SERVER))))
    }

    fn adapter_path(&self, worktree: &Worktree) -> Option<String> {
        if let Some(home) = env_var(worktree, "CLEAN_HOME") {
            return Some(join(&home, "lib/debug/clean_dap.py"));
        }
        let server = self.server_path(worktree)?;
        let home = Path::new(&server).parent()?.parent()?;
        Some(home.join("lib/debug/clean_dap.py").to_string_lossy().into_owned())
    }
}

impl zed::Extension for CleanExtension {
    fn new() -> Self {
        CleanExtension
    }

    fn language_server_command(
        &mut self,
        _id: &LanguageServerId,
        worktree: &Worktree,
    ) -> zed::Result<zed::Command> {
        let command = self.server_path(worktree).ok_or_else(|| {
            "clyde-lsp not found: put a Clean installation's bin folder on the PATH, set \
             CLEAN_HOME, or set lsp.clyde-lsp.binary.path in Zed's settings"
                .to_string()
        })?;
        let args = LspSettings::for_worktree(SERVER, worktree)
            .ok()
            .and_then(|s| s.binary)
            .and_then(|b| b.arguments)
            .unwrap_or_default();
        Ok(zed::Command {
            command,
            args,
            env: worktree.shell_env(),
        })
    }

    fn language_server_initialization_options(
        &mut self,
        _id: &LanguageServerId,
        worktree: &Worktree,
    ) -> zed::Result<Option<serde_json::Value>> {
        Ok(LspSettings::for_worktree(SERVER, worktree)
            .ok()
            .and_then(|s| s.initialization_options))
    }

    fn language_server_workspace_configuration(
        &mut self,
        _id: &LanguageServerId,
        worktree: &Worktree,
    ) -> zed::Result<Option<serde_json::Value>> {
        Ok(LspSettings::for_worktree(SERVER, worktree)
            .ok()
            .and_then(|s| s.settings))
    }

    fn get_dap_binary(
        &mut self,
        adapter_name: String,
        config: DebugTaskDefinition,
        user_provided_debug_adapter_path: Option<String>,
        worktree: &Worktree,
    ) -> Result<DebugAdapterBinary, String> {
        if adapter_name != ADAPTER {
            return Err(format!("unknown debug adapter {adapter_name}"));
        }
        let adapter = user_provided_debug_adapter_path
            .or_else(|| self.adapter_path(worktree))
            .ok_or_else(|| {
                "clean_dap.py not found: set CLEAN_HOME or put the installation's bin folder on the PATH"
                    .to_string()
            })?;
        let python = env_var(worktree, "CLEAN_DAP_PYTHON")
            .or_else(|| worktree.which("python3"))
            .or_else(|| worktree.which("python"))
            .ok_or_else(|| "clean_dap.py needs python3 (with lldb's Python module, or gdb on Linux)".to_string())?;
        let request = self.dap_request_kind(adapter_name, serde_json::from_str(&config.config).unwrap_or_default())?;
        Ok(DebugAdapterBinary {
            command: Some(python),
            arguments: vec![adapter],
            envs: worktree.shell_env(),
            cwd: Some(worktree.root_path()),
            connection: None,
            request_args: StartDebuggingRequestArguments {
                configuration: config.config,
                request,
            },
        })
    }

    fn dap_request_kind(
        &mut self,
        _adapter_name: String,
        config: serde_json::Value,
    ) -> Result<StartDebuggingRequestArgumentsRequest, String> {
        match config.get("request").and_then(|r| r.as_str()) {
            Some("attach") => Err("clean_dap.py starts the program itself: use \"request\": \"launch\"".into()),
            _ => Ok(StartDebuggingRequestArgumentsRequest::Launch),
        }
    }

    fn dap_config_to_scenario(&mut self, config: DebugConfig) -> Result<DebugScenario, String> {
        let DebugRequest::Launch(launch) = config.request else {
            return Err("clean_dap.py starts the program itself; attaching is not supported".into());
        };
        let mut json = serde_json::json!({
            "request": "launch",
            "program": launch.program,
            "args": launch.args,
            "env": launch.envs.into_iter().map(|(k, v)| (k, v.into())).collect::<serde_json::Map<String, serde_json::Value>>(),
        });
        if let Some(cwd) = launch.cwd {
            json["cwd"] = cwd.into();
        }
        if let Some(stop) = config.stop_on_entry {
            json["stopOnEntry"] = stop.into();
        }
        Ok(DebugScenario {
            label: config.label,
            adapter: ADAPTER.into(),
            build: None,
            config: json.to_string(),
            tcp_connection: None,
        })
    }
}

zed::register_extension!(CleanExtension);
