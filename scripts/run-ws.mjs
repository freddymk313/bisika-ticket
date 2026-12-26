import { spawn, spawnSync } from "node:child_process";

const WORKSPACE_DIR_BY_NAME = {
  web: "apps/web",
  "@bisika/database": "packages/database",
  "@bisika/contracts": "packages/contracts",
  "@bisika/domain": "packages/domain",
};

function commandName(base) {
  return process.platform === "win32" ? `${base}.cmd` : base;
}

function isAvailable(base) {
  const res = spawnSync(commandName(base), ["--version"], { stdio: "ignore" });
  return res.status === 0;
}

function runAndForwardSignals(cmd, args) {
  const child = spawn(cmd, args, { stdio: "inherit" });

  const forward = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };
  process.on("SIGINT", () => forward("SIGINT"));
  process.on("SIGTERM", () => forward("SIGTERM"));

  child.on("error", (err) => {
    console.error(err.message);
    process.exit(1);
  });
  child.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 1);
  });
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("Usage: node scripts/run-ws.mjs --filter <pkg> <script> | --all <script>");
  process.exit(1);
}

// Prefer canonical pnpm whenever installed (local dev / CI).
if (isAvailable("pnpm")) {
  if (args[0] === "--all" && args[1]) {
    runAndForwardSignals(commandName("pnpm"), ["-r", "--if-present", "run", args[1]]);
  } else if (args[0] === "--filter" && args[1] && args[2]) {
    runAndForwardSignals(commandName("pnpm"), ["--filter", args[1], "run", args[2]]);
  } else {
    console.error("Invalid arguments:", args.join(" "));
    process.exit(1);
  }
} else if (isAvailable("bun")) {
  // Container fallback when pnpm is not pre-installed (avoids ephemeral Corepack downloads on boot).
  if (args[0] === "--all" && args[1]) {
    runAndForwardSignals(commandName("npm"), ["run", args[1], "--workspaces", "--if-present"]);
  } else if (args[0] === "--filter" && args[1] && args[2]) {
    const dir = WORKSPACE_DIR_BY_NAME[args[1]];
    if (!dir) {
      console.error(`Unknown workspace package: ${args[1]}`);
      process.exit(1);
    }
    runAndForwardSignals(commandName("bun"), ["run", `--filter=./${dir}`, args[2]]);
  } else {
    console.error("Invalid arguments:", args.join(" "));
    process.exit(1);
  }
} else {
  // Last resort: Corepack shim for environments with Node.js + Corepack only.
  if (args[0] === "--all" && args[1]) {
    runAndForwardSignals(commandName("corepack"), ["pnpm", "-r", "--if-present", "run", args[1]]);
  } else if (args[0] === "--filter" && args[1] && args[2]) {
    runAndForwardSignals(commandName("corepack"), ["pnpm", "--filter", args[1], "run", args[2]]);
  } else {
    console.error("Invalid arguments:", args.join(" "));
    process.exit(1);
  }
}
