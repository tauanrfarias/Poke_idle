using System;
using System.IO;
using System.Text;
using System.Reflection;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Windows.Forms;

class Demo {
    const string titulo="PokeIdle Deck | PvP Triagem v2";
    const string anterior="98B2D22D4052B56B34B8DA812218FCEA2F1B03A76A684DFA3D82C3755443A267";
    const string demo2Hash="66BFB93DF4262265C3EADEAC4F037976378EC67E3E7294AB940893C290972048";
    const string baseHash="00C865BD363AB6144450912347B11E2E7D2F46D59558F36180DDDF8400D032A6";
    static string Hash(byte[] b) {
        using(var sha=SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(b)).Replace("-","");
    }
    static string Ler(string nome) {
        using(var leitor=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream(nome)))
            return leitor.ReadToEnd();
    }
    static void Trocar(string arquivo,byte[] dados){
        string temp=arquivo+"."+Guid.NewGuid()+".tmp";
        File.WriteAllBytes(temp,dados);
        File.Replace(temp,arquivo,null);
    }
    [STAThread] static int Main(string[] args){
        try{
            string raiz=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string js=Path.Combine(raiz,@"PokeIdleMulti\extensions\Extensao_20261116215535\comparador-hunt.js");
            string deck=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@"Downloads\PokeIdleDeck-v2026.11.20.exe");
            string backup=js+".pre-demo2.bak";
            byte[] original=File.ReadAllBytes(js+".pre-pvp.bak");
            if(Hash(original)!=baseHash)throw new Exception("Base do AO2 incompatível.");
            byte[] demo=Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(original)+"\r\n;"+Ler("historico.js")+"\r\n;"+Ler("pvp.js"));
            byte[] atual=File.ReadAllBytes(js);
            string hashAtual=Hash(atual);
            bool instalada=hashAtual==Hash(demo);
            if(!instalada && hashAtual!=anterior && hashAtual!=demo2Hash)throw new Exception("A extensão mudou. Os arquivos foram preservados.");
            if(args.Length==1 && args[0]=="/verificar")return instalada?0:2;
            bool instalar=args.Length==1 && args[0]=="/instalar";
            bool restaurar=args.Length==1 && args[0]=="/restaurar";
            if(!instalar && !restaurar){
                var escolha=MessageBox.Show("SIM   •   Abrir o Deck com PvP Triagem v2\nNÃO   •   Restaurar o painel anterior\nCANCELAR   •   Sair\n\nNo editor PvP, clique em PvP · Analisar. O histórico fica no perfil local do jogo. Restaurar mantém os dados.",titulo,MessageBoxButtons.YesNoCancel,MessageBoxIcon.Information);
                if(escolha==DialogResult.Cancel)return 0;
                restaurar=escolha==DialogResult.No;
                if(!restaurar && !File.Exists(deck))throw new Exception("Deck não encontrado em "+deck);
            }
            if(restaurar){
                if(instalada || hashAtual==demo2Hash){
                    var copia=File.ReadAllBytes(backup);
                    if(Hash(copia)!=anterior)throw new Exception("Backup incompatível.");
                    Trocar(js,copia);
                }
                if(args.Length==0)MessageBox.Show("Versão anterior restaurada. Reinicie o Deck.",titulo);
                return 0;
            }
            if(!instalada){
                if(!File.Exists(backup))File.Copy(js,backup);
                if(Hash(File.ReadAllBytes(backup))!=anterior)throw new Exception("Backup incompatível.");
                Trocar(js,demo);
            }
            if(!instalar)Process.Start(new ProcessStartInfo(deck){WorkingDirectory=Path.GetDirectoryName(deck)});
            return 0;
        }catch(Exception e){if(args.Length==0)MessageBox.Show(e.Message,titulo);return 1;}
    }
}
