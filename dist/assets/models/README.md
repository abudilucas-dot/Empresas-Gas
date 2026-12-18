# Modelos dos produtos

Geometrias convertidas dos arquivos SketchUp enviados pelo proprietário do projeto:

| Arquivo para o site | Arquivo original | Download comprimido |
| --- | --- | --- |
| p13.glb.gz | Bujao_gas-P13-01.skp | 105.713 bytes |
| p45.glb.gz | Botijão+P45.skp | 45.566 bytes |
| water.glb.gz | Sem+nome.skp | 206.517 bytes |

Os GLBs preservam as superfícies e as proporções dos arquivos recebidos. No P45, faces coincidentes com normais invertidas foram removidas para corrigir falhas de iluminação e sobreposição. A preparação para a web centraliza e orienta o produto, unifica vértices equivalentes, remove coordenadas UV sem textura e compacta o resultado com gzip. Cada GLB registra o SHA-256 do arquivo original em `extras.viewer.sourceSha256`.

As partes superiores dos botijões são separadas dos próprios triângulos existentes para a vista da alça. Nenhuma geometria artificial de botijão ou de galão é acrescentada. As imagens estáticas do catálogo foram renderizadas a partir destes mesmos GLBs.

O modelo selecionado carrega primeiro. Com o catálogo visível e a animação em repouso, os demais modelos são preparados em segundo plano: arquivos, materiais e shaders ficam em cache para as próximas trocas. Essa preparação não altera a cena exibida nem os movimentos da animação. Em economia de dados, apenas o produto solicitado é carregado. A renderização usa um worker quando o navegador oferece suporte. O carregador glTF é o GLTFLoader do Three.js r160, com a licença MIT preservada em `../three-LICENSE.txt`.
