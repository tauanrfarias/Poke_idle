#!/usr/bin/env bash
set -euo pipefail

cd /mnt/c/Users/tauan/OneDrive/Documentos/ChatGPT/Pokeidle

/mnt/c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe \
  /nologo /target:winexe /optimize+ \
  /r:System.Windows.Forms.dll \
  /r:System.Web.Extensions.dll \
  '/resource:PokeIdleMulti\ao2.js,ao2.js' \
  '/resource:PokeIdleMulti\historico.js,historico.js' \
  '/resource:PokeIdleMulti\pvp.js,pvp.js' \
  '/resource:PokeIdleMulti\fps.js,fps.js' \
  '/resource:PokeIdleMulti\shiny.js,shiny.js' \
  '/resource:extensions\rmt-auto\src\core.js,rmt-core.js' \
  '/resource:extensions\rmt-auto\src\hook.js,rmt-hook.js' \
  '/resource:extensions\rmt-auto\src\engine.js,rmt-engine.js' \
  '/resource:extensions\rmt-auto\src\pricer.js,rmt-pricer.js' \
  '/resource:extensions\rmt-auto\src\ui.js,rmt-ui.js' \
  /out:PokeIdle-Demo3.exe \
  'PokeIdleMulti\Demo3.cs' < /dev/null

./PokeIdle-Demo3.exe /instalar < /dev/null
./PokeIdle-Demo3.exe /verificar < /dev/null
node --check /mnt/d/PokeIdleMulti/extensions/Extensao_20261116215535/comparador-hunt.js

echo "BUILD_AND_INSTALL_OK"
ls -la PokeIdle-Demo3.exe
