using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;

class Demo3 {
    const string Titulo = "PokeIdle Deck | Demo 3";
    const string ExtNome = "PokeIdle RMT Auto";
    const string PastaRmtNome = "PokeIdleRmtAuto";
    const string ExtComparadorPasta = "Extensao_20261116215535";
    const string OrphanRmtExtId = "llkflnffomnnikcakpljeokliangcbld";

    const string BaseAo2Hash = "316A8505EBE8C9B5A06FF59BF8C7D5F256297DD3A366FB9EF3F0E00CEA448FA8";
    const string AnteriorHash = "98B2D22D4052B56B34B8DA812218FCEA2F1B03A76A684DFA3D82C3755443A267";
    const string Demo2Hash = "66BFB93DF4262265C3EADEAC4F037976378EC67E3E7294AB940893C290972048";
    const string PrePvpHash = "00C865BD363AB6144450912347B11E2E7D2F46D59558F36180DDDF8400D032A6";
    const string Demo3PrevHash = "038E7F732F3A2255772CFA3B26B2C4E582B03D52479A4339328FA7BA56EC5513";
    const string Demo3FpsHash = "536C7A453471F8D5ABF00DE6512A400E6BAC91DEE6547605E7B0947CB43A9D6E";
    const string Demo3ShinyHash = "26561FCDD416B3FD407A5B6ED3557662A26112E24423251813100305AA7FDF9D";
    const string Demo3DiasHash = "18608848F8D476D2B0A56EDE2AF5677053BE46B8A2F6C0CDE6605F63ECFAED3B";

    static readonly UTF8Encoding Utf8SemBom = new UTF8Encoding(false);

    static readonly string[][] RmtArquivos = new string[][] {
        new[] { "rmt-core.js",   @"rmt\core.js" },
        new[] { "rmt-hook.js",   @"rmt\hook.js" },
        new[] { "rmt-engine.js", @"rmt\engine.js" },
        new[] { "rmt-pricer.js", @"rmt\pricer.js" },
        new[] { "rmt-ui.js",     @"rmt\ui.js" }
    };

    static readonly string[] RmtMatchesEsperados = new[] { "https://pokeidle.io/*" };
    static readonly string[] RmtJsEsperados = new[] {
        "rmt/core.js",
        "rmt/hook.js",
        "rmt/engine.js",
        "rmt/pricer.js",
        "rmt/ui.js"
    };

    static string Hash(byte[] b) {
        using (var sha = SHA256.Create()) {
            return BitConverter.ToString(sha.ComputeHash(b)).Replace("-", "");
        }
    }

    static byte[] LerBytes(string nome) {
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(nome)) {
            if (stream == null) {
                throw new Exception("Recurso embutido ausente: " + nome);
            }
            using (var ms = new MemoryStream()) {
                stream.CopyTo(ms);
                return ms.ToArray();
            }
        }
    }

    static string Ler(string nome) {
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(nome)) {
            if (stream == null) {
                throw new Exception("Recurso embutido ausente: " + nome);
            }
            using (var leitor = new StreamReader(stream, Encoding.UTF8, true)) {
                return leitor.ReadToEnd();
            }
        }
    }

    static void EscreverAtomico(string arquivo, byte[] dados) {
        string dir = Path.GetDirectoryName(arquivo);
        if (!string.IsNullOrEmpty(dir)) {
            Directory.CreateDirectory(dir);
        }
        string temp = arquivo + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try {
            File.WriteAllBytes(temp, dados);
            if (File.Exists(arquivo)) {
                File.Replace(temp, arquivo, null);
            } else {
                File.Move(temp, arquivo);
            }
        } catch {
            try { if (File.Exists(temp)) File.Delete(temp); } catch { }
            throw;
        }
    }

    static string CalcularExtId(string pastaWin) {
        string normalizada = Path.GetFullPath(pastaWin).TrimEnd('\\');
        using (var sha = SHA256.Create()) {
            byte[] hash = sha.ComputeHash(Encoding.Unicode.GetBytes(normalizada));
            var sb = new StringBuilder(32);
            for (int i = 0; i < 16; i++) {
                sb.Append((char)('a' + (hash[i] >> 4)));
                sb.Append((char)('a' + (hash[i] & 0xF)));
            }
            return sb.ToString();
        }
    }

    static string FormatarJson(string json) {
        var sb = new StringBuilder(json.Length + 256);
        bool emString = false;
        bool escapado = false;
        int nivel = 0;
        for (int i = 0; i < json.Length; i++) {
            char c = json[i];
            if (emString) {
                sb.Append(c);
                if (escapado) {
                    escapado = false;
                } else if (c == '\\') {
                    escapado = true;
                } else if (c == '"') {
                    emString = false;
                }
                continue;
            }
            if (char.IsWhiteSpace(c)) continue;
            switch (c) {
                case '"':
                    emString = true;
                    sb.Append(c);
                    break;
                case '{':
                case '[':
                    sb.Append(c);
                    int prox = i + 1;
                    while (prox < json.Length && char.IsWhiteSpace(json[prox])) prox++;
                    if (prox < json.Length && ((c == '{' && json[prox] == '}') || (c == '[' && json[prox] == ']'))) {
                        sb.Append(json[prox]);
                        i = prox;
                    } else {
                        nivel++;
                        sb.Append("\r\n");
                        sb.Append(' ', nivel * 2);
                    }
                    break;
                case '}':
                case ']':
                    nivel--;
                    sb.Append("\r\n");
                    sb.Append(' ', nivel * 2);
                    sb.Append(c);
                    break;
                case ',':
                    sb.Append(c);
                    sb.Append("\r\n");
                    sb.Append(' ', nivel * 2);
                    break;
                case ':':
                    sb.Append(": ");
                    break;
                default:
                    sb.Append(c);
                    break;
            }
        }
        return sb.ToString();
    }

    static string ObterString(Dictionary<string, object> dict, string chave) {
        object val;
        if (dict != null && dict.TryGetValue(chave, out val) && val != null) {
            return Convert.ToString(val);
        }
        return "";
    }

    static bool EhEntradaRmt(Dictionary<string, object> item, string extId, string destinoNorm) {
        if (item == null) return false;
        string id = ObterString(item, "Id");
        string folder = ObterString(item, "Folder").TrimEnd('\\');
        string name = ObterString(item, "Name");
        if (id.Equals(extId, StringComparison.OrdinalIgnoreCase)) return true;
        if (id.Equals(OrphanRmtExtId, StringComparison.OrdinalIgnoreCase)) return true;
        if (folder.Equals(destinoNorm, StringComparison.OrdinalIgnoreCase)) return true;
        if (folder.Equals(PastaRmtNome, StringComparison.OrdinalIgnoreCase)) return true;
        if (folder.EndsWith(@"\" + PastaRmtNome, StringComparison.OrdinalIgnoreCase)) return true;
        if (name.Equals(ExtNome, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    static List<Dictionary<string, object>> LerExtensionsJson(string path) {
        if (!File.Exists(path)) {
            return new List<Dictionary<string, object>>();
        }
        string texto = File.ReadAllText(path, Encoding.UTF8);
        if (texto.Length > 0 && texto[0] == '\uFEFF') {
            texto = texto.Substring(1);
        }
        texto = texto.Trim();
        if (texto.Length == 0) {
            return new List<Dictionary<string, object>>();
        }
        var ser = new JavaScriptSerializer();
        var lista = ser.Deserialize<List<Dictionary<string, object>>>(texto);
        return lista ?? new List<Dictionary<string, object>>();
    }

    static void SalvarExtensionsJson(string path, List<Dictionary<string, object>> lista) {
        var ser = new JavaScriptSerializer();
        string compacto = ser.Serialize(lista);
        string formatado = FormatarJson(compacto) + "\r\n";
        EscreverAtomico(path, Utf8SemBom.GetBytes(formatado));
    }

    static void RemoverRegistroRmt(string extJsonPath, string extId, string destinoNorm) {
        if (!File.Exists(extJsonPath)) return;
        var lista = LerExtensionsJson(extJsonPath);
        int antes = lista.Count;
        lista.RemoveAll(item => EhEntradaRmt(item, extId, destinoNorm));
        if (lista.Count != antes) {
            SalvarExtensionsJson(extJsonPath, lista);
        }
    }

    static bool VerificarSemRegistroRmt(string extJsonPath, string extId, string destinoNorm) {
        if (!File.Exists(extJsonPath)) return true;
        try {
            var lista = LerExtensionsJson(extJsonPath);
            foreach (var item in lista) {
                if (EhEntradaRmt(item, extId, destinoNorm)) return false;
            }
            return true;
        } catch {
            return false;
        }
    }

    static List<string> ParaListaStrings(object valor) {
        var resultado = new List<string>();
        if (valor == null || valor is string) return resultado;
        var enumeravel = valor as IEnumerable;
        if (enumeravel == null) return resultado;
        foreach (object item in enumeravel) {
            if (item != null) {
                resultado.Add(Convert.ToString(item));
            }
        }
        return resultado;
    }

    static bool ListasIguais(List<string> atual, string[] esperado, StringComparison cmp) {
        if (atual == null || esperado == null || atual.Count != esperado.Length) return false;
        for (int i = 0; i < esperado.Length; i++) {
            if (!atual[i].Equals(esperado[i], cmp)) return false;
        }
        return true;
    }

    static bool EhEntradaContentScriptRmt(Dictionary<string, object> cs) {
        if (cs == null) return false;
        object jsObj;
        if (!cs.TryGetValue("js", out jsObj)) return false;
        var js = ParaListaStrings(jsObj);
        foreach (string s in js) {
            if (s.StartsWith("rmt/", StringComparison.OrdinalIgnoreCase) ||
                s.StartsWith(@"rmt\", StringComparison.OrdinalIgnoreCase)) {
                return true;
            }
        }
        return false;
    }

    static bool EhEntradaContentScriptRmtExata(Dictionary<string, object> cs) {
        if (cs == null) return false;
        object matchesObj;
        object jsObj;
        if (!cs.TryGetValue("matches", out matchesObj)) return false;
        if (!cs.TryGetValue("js", out jsObj)) return false;
        if (!ObterString(cs, "run_at").Equals("document_start", StringComparison.Ordinal)) return false;
        if (!ObterString(cs, "world").Equals("MAIN", StringComparison.Ordinal)) return false;
        if (!ListasIguais(ParaListaStrings(matchesObj), RmtMatchesEsperados, StringComparison.Ordinal)) return false;
        if (!ListasIguais(ParaListaStrings(jsObj), RmtJsEsperados, StringComparison.Ordinal)) return false;
        return true;
    }

    static Dictionary<string, object> CriarEntradaContentScriptRmt() {
        var entrada = new Dictionary<string, object>();
        entrada["matches"] = new string[] { "https://pokeidle.io/*" };
        entrada["run_at"] = "document_start";
        entrada["world"] = "MAIN";
        entrada["js"] = new string[] {
            "rmt/core.js",
            "rmt/hook.js",
            "rmt/engine.js",
            "rmt/pricer.js",
            "rmt/ui.js"
        };
        return entrada;
    }

    static Dictionary<string, object> LerManifestJson(string path) {
        string texto = File.ReadAllText(path, Encoding.UTF8);
        if (texto.Length > 0 && texto[0] == '\uFEFF') {
            texto = texto.Substring(1);
        }
        var ser = new JavaScriptSerializer();
        var obj = ser.Deserialize<Dictionary<string, object>>(texto);
        if (obj == null) {
            throw new Exception("Manifest inválido em:\n" + path);
        }
        return obj;
    }

    static void SalvarManifestJson(string path, Dictionary<string, object> manifest) {
        var ser = new JavaScriptSerializer();
        string compacto = ser.Serialize(manifest);
        string formatado = FormatarJson(compacto) + "\r\n";
        EscreverAtomico(path, Utf8SemBom.GetBytes(formatado));
    }

    static bool VerificarManifestRmt(string manifestPath) {
        if (!File.Exists(manifestPath)) return false;
        try {
            var manifest = LerManifestJson(manifestPath);
            object csObj;
            if (!manifest.TryGetValue("content_scripts", out csObj) || csObj is string) return false;
            var lista = csObj as IEnumerable;
            if (lista == null) return false;
            int matches = 0;
            bool exato = false;
            foreach (object item in lista) {
                var cs = item as Dictionary<string, object>;
                if (!EhEntradaContentScriptRmt(cs)) continue;
                matches++;
                if (EhEntradaContentScriptRmtExata(cs)) {
                    exato = true;
                }
            }
            return matches == 1 && exato;
        } catch {
            return false;
        }
    }

    static void GarantirManifestRmt(string manifestPath, string manifestBackup) {
        if (!File.Exists(manifestPath)) {
            throw new Exception("Manifest da extensão não encontrado em:\n" + manifestPath);
        }
        if (VerificarManifestRmt(manifestPath)) return;
        if (!File.Exists(manifestBackup)) {
            File.Copy(manifestPath, manifestBackup);
        }
        var manifest = LerManifestJson(manifestPath);
        var novaLista = new List<object>();
        bool inseriuRmt = false;
        object csObj;
        if (manifest.TryGetValue("content_scripts", out csObj) && !(csObj is string)) {
            var existente = csObj as IEnumerable;
            if (existente != null) {
                foreach (object item in existente) {
                    var cs = item as Dictionary<string, object>;
                    if (EhEntradaContentScriptRmt(cs)) {
                        if (!inseriuRmt) {
                            novaLista.Add(CriarEntradaContentScriptRmt());
                            inseriuRmt = true;
                        }
                    } else {
                        novaLista.Add(item);
                    }
                }
            }
        }
        if (!inseriuRmt) {
            novaLista.Add(CriarEntradaContentScriptRmt());
        }
        manifest["content_scripts"] = novaLista;
        SalvarManifestJson(manifestPath, manifest);
    }

    static void RestaurarManifestRmt(string manifestPath, string manifestBackup) {
        if (File.Exists(manifestBackup)) {
            EscreverAtomico(manifestPath, File.ReadAllBytes(manifestBackup));
            return;
        }
        if (!File.Exists(manifestPath)) return;
        var manifest = LerManifestJson(manifestPath);
        object csObj;
        if (!manifest.TryGetValue("content_scripts", out csObj) || csObj is string) return;
        var existente = csObj as IEnumerable;
        if (existente == null) return;
        var novaLista = new List<object>();
        bool removeu = false;
        foreach (object item in existente) {
            var cs = item as Dictionary<string, object>;
            if (EhEntradaContentScriptRmt(cs)) {
                removeu = true;
            } else {
                novaLista.Add(item);
            }
        }
        if (removeu) {
            manifest["content_scripts"] = novaLista;
            SalvarManifestJson(manifestPath, manifest);
        }
    }

    static void SincronizarArquivosRmt(string extComparadorDir) {
        Directory.CreateDirectory(Path.Combine(extComparadorDir, "rmt"));
        foreach (var par in RmtArquivos) {
            byte[] esperado = LerBytes(par[0]);
            string alvo = Path.Combine(extComparadorDir, par[1]);
            if (!File.Exists(alvo) || Hash(File.ReadAllBytes(alvo)) != Hash(esperado)) {
                EscreverAtomico(alvo, esperado);
            }
        }
    }

    static void RemoverArquivosRmt(string extComparadorDir) {
        foreach (var par in RmtArquivos) {
            string alvo = Path.Combine(extComparadorDir, par[1]);
            if (File.Exists(alvo)) {
                File.Delete(alvo);
            }
        }
        string pastaRmt = Path.Combine(extComparadorDir, "rmt");
        if (Directory.Exists(pastaRmt) && Directory.GetFileSystemEntries(pastaRmt).Length == 0) {
            Directory.Delete(pastaRmt);
        }
    }

    static bool VerificarArquivosRmt(string extComparadorDir) {
        foreach (var par in RmtArquivos) {
            string alvo = Path.Combine(extComparadorDir, par[1]);
            if (!File.Exists(alvo)) return false;
            if (Hash(File.ReadAllBytes(alvo)) != Hash(LerBytes(par[0]))) return false;
        }
        return true;
    }

    static string EncontrarDeck() {
        string downloads = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        string[] diretos = new[] {
            Path.Combine(downloads, "PokeIdleDeck-v2026.11.20.exe"),
            Path.Combine(baseDir, "PokeIdleDeck-v2026.11.20.exe")
        };
        foreach (string caminho in diretos) {
            if (File.Exists(caminho)) return caminho;
        }
        string[] pastas = new[] { downloads, baseDir };
        foreach (string pasta in pastas) {
            if (!Directory.Exists(pasta)) continue;
            string[] candidatos = Directory.GetFiles(pasta, "PokeIdleDeck-*.exe");
            if (candidatos.Length > 0) {
                Array.Sort(candidatos, StringComparer.OrdinalIgnoreCase);
                return candidatos[candidatos.Length - 1];
            }
        }
        return null;
    }

    [STAThread]
    static int Main(string[] args) {
        try {
            bool verificar = args.Length == 1 && args[0].Equals("/verificar", StringComparison.OrdinalIgnoreCase);
            bool instalar = args.Length == 1 && args[0].Equals("/instalar", StringComparison.OrdinalIgnoreCase);
            bool restaurar = args.Length == 1 && args[0].Equals("/restaurar", StringComparison.OrdinalIgnoreCase);
            bool interativo = args.Length == 0;

            if (!verificar && !instalar && !restaurar && !interativo) {
                return 1;
            }

            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string extRoot = Path.Combine(localApp, @"PokeIdleMulti\extensions");
            string extComparadorDir = Path.Combine(extRoot, ExtComparadorPasta);
            string js = Path.Combine(extComparadorDir, "comparador-hunt.js");
            string manifestPath = Path.Combine(extComparadorDir, "manifest.json");
            string manifestBackup = manifestPath + ".pre-demo3.bak";
            string preAo2 = js + ".pre-ao2.bak";
            string backup = js + ".pre-demo2.bak";
            string destinoRmtOrfao = Path.GetFullPath(Path.Combine(extRoot, PastaRmtNome)).TrimEnd('\\');
            string extJson = Path.Combine(extRoot, "extensions.json");
            string extIdOrfao = CalcularExtId(destinoRmtOrfao);

            if (!File.Exists(preAo2)) {
                throw new Exception("Base do AO2 não encontrada em:\n" + preAo2);
            }
            byte[] original = File.ReadAllBytes(preAo2);
            if (Hash(original) != BaseAo2Hash) {
                throw new Exception("Base do AO2 incompatível.");
            }

            byte[] demo = Utf8SemBom.GetBytes(
                Encoding.UTF8.GetString(original) +
                "\r\n;" + Ler("ao2.js") +
                "\r\n;" + Ler("historico.js") +
                "\r\n;" + Ler("pvp.js") +
                "\r\n;" + Ler("fps.js") +
                "\r\n;" + Ler("shiny.js")
            );
            string hashDemo3 = Hash(demo);

            bool jsExiste = File.Exists(js);
            string hashAtual = jsExiste ? Hash(File.ReadAllBytes(js)) : "";
            bool jsInstalado = hashAtual == hashDemo3;
            bool hashConhecido = jsInstalado ||
                hashAtual == Demo3DiasHash ||
                hashAtual == Demo3ShinyHash ||
                hashAtual == Demo3FpsHash ||
                hashAtual == Demo3PrevHash ||
                hashAtual == AnteriorHash ||
                hashAtual == Demo2Hash ||
                hashAtual == PrePvpHash ||
                hashAtual == BaseAo2Hash;

            if (verificar) {
                bool tudoOk = jsInstalado &&
                    VerificarArquivosRmt(extComparadorDir) &&
                    VerificarManifestRmt(manifestPath) &&
                    VerificarSemRegistroRmt(extJson, extIdOrfao, destinoRmtOrfao);
                return tudoOk ? 0 : 2;
            }

            if (!jsExiste || !hashConhecido) {
                throw new Exception("A extensão comparador-hunt.js mudou. Os arquivos foram preservados.");
            }

            string deck = null;
            if (interativo) {
                var escolha = MessageBox.Show(
                    "SIM • Abrir o Deck com Demo 3 (UI Dark + PvP v2 + RMT Auto + Precificador + FPS + Estimativa Shiny)\n" +
                    "NÃO • Restaurar versão anterior\n" +
                    "CANCELAR • Sair\n\n" +
                    "No editor PvP, clique em PvP (Triagem v2 + Upgrades RMT completo). No Mercado, clique em RMT (Comprar, Listar e Precificar) ou em Precificador na borda esquerda. Para desempenho, clique em FPS. Para capturas e estimativa até o Shiny, clique em ✦. O histórico e as regras ficam no perfil local do jogo. Restaurar mantém os dados.",
                    Titulo,
                    MessageBoxButtons.YesNoCancel,
                    MessageBoxIcon.Information
                );
                if (escolha == DialogResult.Cancel) return 0;
                restaurar = escolha == DialogResult.No;
                if (!restaurar) {
                    deck = EncontrarDeck();
                    if (deck == null) {
                        throw new Exception("PokeIdle Deck não encontrado em Downloads ou na pasta atual.");
                    }
                }
            }

            if (restaurar) {
                if (hashAtual != AnteriorHash) {
                    if (!File.Exists(backup)) {
                        throw new Exception("Backup anterior não encontrado em:\n" + backup);
                    }
                    byte[] copia = File.ReadAllBytes(backup);
                    if (Hash(copia) != AnteriorHash) {
                        throw new Exception("Backup incompatível.");
                    }
                    EscreverAtomico(js, copia);
                }
                RestaurarManifestRmt(manifestPath, manifestBackup);
                RemoverArquivosRmt(extComparadorDir);
                RemoverRegistroRmt(extJson, extIdOrfao, destinoRmtOrfao);
                if (interativo) {
                    MessageBox.Show("Versão anterior restaurada. Reinicie o Deck.", Titulo, MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
                return 0;
            }

            if (!jsInstalado) {
                if (!File.Exists(backup)) {
                    File.Copy(js, backup);
                }
                EscreverAtomico(js, demo);
            }

            Directory.CreateDirectory(extRoot);
            SincronizarArquivosRmt(extComparadorDir);
            GarantirManifestRmt(manifestPath, manifestBackup);
            RemoverRegistroRmt(extJson, extIdOrfao, destinoRmtOrfao);

            if (!instalar) {
                Process.Start(new ProcessStartInfo(deck) {
                    WorkingDirectory = Path.GetDirectoryName(deck)
                });
            }
            return 0;
        } catch (Exception e) {
            if (args.Length == 0) {
                MessageBox.Show(e.Message, Titulo, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            return 1;
        }
    }
}
