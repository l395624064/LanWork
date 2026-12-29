using System;
using System.Diagnostics;
using System.IO;

internal static class Launcher {
    public static int Main(string[] args) {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        bool demo = args.Length == 1 && args[0] == "--demo";
        if (args.Length > 1 || (args.Length == 1 && !demo && args[0] != "--new")) {
            Console.Error.WriteLine("Usage: LanWork-Community.exe [--new | --demo]");
            return 2;
        }
        var options = new ProcessStartInfo {
            FileName = "__NODE_EXE__",
            Arguments = demo ? "examples/write-review.cjs" :
                "examples/workbench.cjs --open" + (args.Length == 1 ? " --new" : ""),
            WorkingDirectory = root,
            UseShellExecute = false
        };
        try {
            using (Process child = Process.Start(options)) {
                child.WaitForExit();
                return child.ExitCode;
            }
        } catch (Exception e) {
            Console.Error.WriteLine(e.Message);
            return 1;
        }
    }
}
