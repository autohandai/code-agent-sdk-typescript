import {expect,it} from 'bun:test';
import {Transport,buildCliArgs} from '../transport/transport.js';
it('rejects obsolete generated options before launching a CLI',async()=>{
 const transport=new Transport({cliPath:'/does-not-exist',autoSaveInterval:30});
 await expect(transport.start()).rejects.toThrow('unsupported by the current CLI');
});

it('makes ephemeral persistence an explicit opt-in',()=>{
 expect(buildCliArgs({})).not.toContain('--ephemeral');
 expect(buildCliArgs({ephemeral:true})).toContain('--ephemeral');
});

it('uses the long auto-commit flag so -c remains continue', () => {
 const args = buildCliArgs({ autoCommit: true });
 expect(args).toContain('--auto-commit');
 expect(args).not.toContain('-c');
});

it('forwards run budgets, settings and tool policy as separate arguments', () => {
  expect(buildCliArgs({ noDaemon: true, syncSettings: false, searchEngine: "brave", maxRequests: 4, maxDurationSeconds: 60, profile: "review", settingOverrides: ["ui.theme=aurora"], allowedTools: ["read_file", "run_command(git:*)"], disallowedTools: ["delete_path"] })).toEqual(["--mode", "rpc", "--no-daemon", "--sync-settings", "false", "--search-engine", "brave", "--max-requests", "4", "--max-duration", "60", "--profile", "review", "--set", "ui.theme=aurora", "--allowed-tools", "read_file", "--allowed-tools", "run_command(git:*)", "--disallowed-tools", "delete_path"]);
});
