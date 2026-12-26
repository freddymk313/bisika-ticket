import { spawn, spawnSync } from "node:child_process";

const WORKSPACE_DIR_BY_NAME = {
  web: "apps/web",
  "@bisika/database": "packages/database",
  "@bisika/contracts": "packages/contracts",
  "@bisika/domain": "packages/domain",
};

const IS_WIN = process.platform === "win32";
const SAFE_WIN_TOKEN_RE = /^[A-Za-z0-9@/_.:=-]+$/;

function commandName(base) {
  return IS_WIN ? `${base}.cmd` : base;
}

function validateWindowsToken(token) {
  if (typeof token !== "string" || !SAFE_WIN_TOKEN_RE.test(token)) {
    throw new Error(`Unsafe command token for Windows shell: ${String(token)}`);
  }
  return token;
}

function resolveInvocation(base, args) {
  const cmd = commandName(base);
  if (!IS_WIN) {
    return { cmd, args, options: {} };
  }

  const tokens = [cmd, ...args].map(validateWindowsToken);
  const comspec = process.env.ComSpec || "cmd.exe";
  return {
    cmd: comspec,
    args: ["/d", "/s", "/c", `"${tokens.join(" ")}"`],
    options: { windowsVerbatimArguments: true },
  };
}

function isAvailable(base) {
  const invocation = resolveInvocation(base, ["--version"]);
  const res = spawnSync(invocation.cmd, invocation.args, {
    stdio: "ignore",
    ...invocation.options,
  });
  return res.status === 0;
}

function runAndForwardSignals(base, args) {
  let invocation;
  try {
    invocation = resolveInvocation(base, args);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const child = spawn(invocation.cmd, invocation.args, {
    stdio: "inherit",
    ...invocation.options,
  });

  const forward = (signal) => {
    if (!child.killed) {
      try {
        child.kill(signal);
      } catch {
        // Ignore if child already exited.
      }
    }
  };
  const onSigint = () => forward("SIGINT");
  const onSigterm = () => forward("SIGTERM");
  process.on("SIGINT", onSigint);
  process.on("SIGTERM", onSigterm);

  child.on("error", (err) => {
    process.off("SIGINT", onSigint);
    process.off("SIGTERM", onSigterm);
    console.error(err.message);
    process.exit(1);
  });
  child.on("exit", (code, signal) => {
    process.off("SIGINT", onSigint);
    process.off("SIGTERM", onSigterm);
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
    runAndForwardSignals("pnpm", ["-r", "--if-present", "run", args[1]]);
  } else if (args[0] === "--filter" && args[1] && args[2]) {
    runAndForwardSignals("pnpm", ["--filter", args[1], "run", args[2]]);
  } else {
    console.error("Invalid arguments:", args.join(" "));
    process.exit(1);
  }
} else if (isAvailable("bun")) {
  // Container fallback when pnpm is not pre-installed (avoids ephemeral Corepack downloads on boot).
  if (args[0] === "--all" && args[1]) {
    runAndForwardSignals("npm", ["run", args[1], "--workspaces", "--if-present"]);
  } else if (args[0] === "--filter" && args[1] && args[2]) {
    const dir = WORKSPACE_DIR_BY_NAME[args[1]];
    if (!dir) {
      console.error(`Unknown workspace package: ${args[1]}`);
      process.exit(1);
    }
    runAndForwardSignals("bun", ["run", `--filter=./${dir}`, args[2]]);
  } else {
    console.error("Invalid arguments:", args.join(" "));
    process.exit(1);
  }
} else {
  // Last resort: Corepack shim for environments with Node.js + Corepack only.
  if (args[0] === "--all" && args[1]) {
    runAndForwardSignals("corepack", ["pnpm", "-r", "--if-present", "run", args[1]]);
  } else if (args[0] === "--filter" && args[1] && args[2]) {
    runAndForwardSignals("corepack", ["pnpm", "--filter", args[1], "run", args[2]]);
  } else {
    console.error("Invalid arguments:", args.join(" "));
    process.exit(1);
  }
}
