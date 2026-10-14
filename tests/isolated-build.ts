import { cp, mkdir, mkdtemp, readdir, realpath, rm, symlink, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

// Runtime copies, never source/environment copies. ISR and image caches must
// not be shared with the normal localhost build or another disposable server.
export async function isolatedBuild() {
  const project = process.cwd();
  const temporaryRoot = await realpath(tmpdir());
  const directory = await mkdtemp(join(temporaryRoot, "nahidestes-qa-build-"));
  const modules = join(directory, "node_modules");
  async function stop() {
    const actual = await realpath(directory);
    if (dirname(actual).toLowerCase() !== temporaryRoot.toLowerCase() || !basename(actual).startsWith("nahidestes-qa-build-")) throw new Error("Unsafe QA build cleanup target");
    // Unlink the dependency junction first; never traverse/delete dependencies.
    await unlink(modules).catch((error: NodeJS.ErrnoException) => { if (error.code !== "ENOENT") throw error; });
    await rm(actual, { recursive: true, force: true });
  }
  try {
    await symlink(resolve(project, "node_modules"), modules, process.platform === "win32" ? "junction" : "dir");
    await mkdir(join(directory, ".next"));
    for (const file of await readdir(join(project, ".next"), { withFileTypes: true })) {
      if (file.isFile() || ["server", "static", "node_modules"].includes(file.name)) await cp(join(project, ".next", file.name), join(directory, ".next", file.name), { recursive: true, dereference: file.name === "node_modules" });
    }
    await cp(join(project, "package.json"), join(directory, "package.json"));
    await cp(join(project, "next.config.ts"), join(directory, "next.config.ts"));
    await cp(join(project, "public"), join(directory, "public"), { recursive: true });
    await mkdir(join(directory, "app"));
    return { directory, executable: join(project, "node_modules/next/dist/bin/next"), stop };
  } catch (error) { await stop(); throw error; }
}
