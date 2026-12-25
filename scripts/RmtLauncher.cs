using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Windows.Forms;

class RmtLauncher {
    const string Titulo = "PokeIdle Deck | RMT Auto";
    const string ExtNome = "PokeIdle RMT Auto";
    const string PastaDestinoNome = "PokeIdleRmtAuto";

    static string CalcularExtId(string pastaWin) {
        using (var sha = SHA256.Create()) {
            byte[] hash = sha.ComputeHash(Encoding.Unicode.GetBytes(pastaWin));
            var sb = new StringBuilder(32);
            for (int i = 0; i < 16; i++) {
                sb.Append((char)('a' + (hash[i] >> 4)));
                sb.Append((char)('a' + (hash[i] & 0xF)));
            }
            return sb.ToString();
        }
    }

    static void CopiarExtensao(string origem, string destino) {
        string srcOrigem = Path.Combine(origem, "src");
        string srcDestino = Path.Combine(destino, "src");
        if (!File.Exists(Path.Combine(origem, "manifest.json")) || !Directory.Exists(srcOrigem)) {
            throw new Exception("Pasta da extensão não encontrada em:\n" + origem);
        }
        Directory.CreateDirectory(srcDestino);
        File.Copy(Path.Combine(origem, "manifest.json"), Path.Combine(destino, "manifest.json"), true);
        foreach (string arq in Directory.GetFiles(srcOrigem, "*.js")) {
            File.Copy(arq, Path.Combine(srcDestino, Path.GetFileName(arq)), true);
        }
    }

    static string EscaparJson(string s) {
        return s.Replace("\\", "\\\\").Replace("\"", "\\\"");
    }

    static void GarantirRegistro(string extJsonPath, string extId, string pastaWin) {
        string entrada =
            "  {\r\n" +
            "    \"Id\": \"" + extId + "\",\r\n" +
            "    \"Folder\": \"" + EscaparJson(pastaWin) + "\",\r\n" +
            "    \"Name\": \"" + ExtNome + "\",\r\n" +
            "    \"Popup\": null,\r\n" +
            "    \"Icon\": null,\r\n" +
            "    \"Options\": null,\r\n" +
            "    \"OpensWindow\": false\r\n" +
            "  }";

        if (!File.Exists(extJsonPath)) {
            File.WriteAllText(extJsonPath, "[\r\n" + entrada + "\r\n]\r\n", new UTF8Encoding(false));
            return;
        }

        string conteudo = File.ReadAllText(extJsonPath, Encoding.UTF8);
        if (conteudo.IndexOf(extId, StringComparison.OrdinalIgnoreCase) >= 0 ||
            conteudo.IndexOf(PastaDestinoNome, StringComparison.OrdinalIgnoreCase) >= 0) {
            return;
        }

        int posFim = conteudo.LastIndexOf(']');
        if (posFim < 0) throw new Exception("extensions.json em formato inválido.");

        string antes = conteudo.Substring(0, posFim).TrimEnd();
        string separador = antes.EndsWith("[") ? "\r\n" : ",\r\n";
        string novo = antes + separador + entrada + "\r\n]\r\n";

        string temp = extJsonPath + "." + Guid.NewGuid() + ".tmp";
        File.WriteAllText(temp, novo, new UTF8Encoding(false));
        File.Replace(temp, extJsonPath, null);
    }

    [STAThread]
    static int Main(string[] args) {
        try {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string origem = Path.Combine(baseDir, @"extensions\rmt-auto");
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string extRoot = Path.Combine(localApp, @"PokeIdleMulti\extensions");
            string destino = Path.Combine(extRoot, PastaDestinoNome);
            string extJson = Path.Combine(extRoot, "extensions.json");
            string deck = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), @"Downloads\PokeIdleDeck-v2026.11.20.exe");

            Directory.CreateDirectory(extRoot);
            CopiarExtensao(origem, destino);
            string extId = CalcularExtId(destino);
            GarantirRegistro(extJson, extId, destino);

            bool soInstalar = args.Length == 1 && args[0].Equals("/instalar", StringComparison.OrdinalIgnoreCase);
            if (soInstalar) return 0;

            if (!File.Exists(deck)) {
                throw new Exception("PokeIdle Deck não encontrado em:\n" + deck);
            }

            Process.Start(new ProcessStartInfo(deck) {
                WorkingDirectory = Path.GetDirectoryName(deck)
            });
            return 0;
        } catch (Exception ex) {
            if (args.Length == 0) {
                MessageBox.Show(ex.Message, Titulo, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            return 1;
        }
    }
}
