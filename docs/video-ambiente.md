# Vídeo de fundo da home

A home (`/`) tem um fundo em três camadas: uma imagem escura (`public/fundo/cascavel-noite.svg`), o vídeo ambiente por
cima e um gradiente escuro pra manter o contraste do texto. O botão de pausa/retomar fica no canto inferior direito.
Com "reduzir movimento" ligado no sistema da pessoa, o vídeo abre pausado e o botão "Retomar vídeo" fica disponível.

## O vídeo atual

`public/video/cascavel-ambiente.mp4` (40 s em loop, 960x540, sem áudio, ~1,9 MB). **Não é filmagem**: é um slideshow com
movimento suave de câmera e dissolvência montado com 5 fotos reais de Cascavel do Wikimedia Commons:

| Foto | Autor | Licença |
| --- | --- | --- |
| Fotos do Centro de Cascavel | Fabio Covaleski | CC BY-SA 4.0 |
| Foto da Praça do Migrante tirada a noite com Drone | Fabio Covaleski | CC BY-SA 4.0 |
| Cascavel-Vista aérea | Claiton Biaggi | domínio público |
| Fotos do Centro de Cascavel Noite By Drone | Fabio Covaleski | CC BY-SA 4.0 |
| Vista de Cascavel (Paraná) | usuário Flickr 7246301@N05 | CC BY-SA 2.0 |

A atribuição aparece no rodapé da home. Como o vídeo é uma adaptação de obras CC BY-SA, ele continua nessa licença.

Para regerar: baixe as fotos (`f1.jpg`, `f3.jpg`, `f6.jpg`, `f2.jpg`, `f0.jpg`, na ordem acima, 1920 px de largura) numa
pasta e rode `python3 tools/gera-video-cascavel.py <pasta> <saida>` (precisa de ffmpeg e PIL). Depois reduza com
`ffmpeg -i saida.mp4 -vf scale=960:540 -c:v libx264 -crf 33 -preset slow -movflags +faststart -an public/video/cascavel-ambiente.mp4`.

## Trocar por filmagem real

Coloque a filmagem em `public/video/cascavel-ambiente.mp4` (e, se quiser, `cascavel-ambiente.webm`), sem áudio, até
1080p, 10–20 s em loop, uns 5 MB no máximo, e use só material que você tenha direito de usar. O build detecta os
arquivos sozinho. Se trocar, ajuste ou remova a linha de créditos em `src/components/portal/RodapeDoPortal.tsx`.
