# Imagens do tema de Natal

Como trocar: salve o arquivo na pasta do modelo, com o nome exato da tabela, e recarregue a página. Não precisa
mexer no código. Vale `.webp`, `.jpg`, `.png` ou `.avif`. Se faltar a versão de celular, a de computador aparece
nas duas telas. Sem arquivo, fica o desenho provisório. Para publicar, o site precisa ser gerado de novo.

Peso: até 400 KB nos fundos e até 200 KB nos objetos.

## Modelo 1, pôster: `public/natal/1-cascavel/`

| Arquivo                 | Onde entra            | Tamanho     | Fundo transparente | Área livre                                                                              |
| ----------------------- | --------------------- | ----------- | ------------------ | --------------------------------------------------------------------------------------- |
| `fundo-computador.webp` | primeira tela inteira | 2560 x 1440 | não                | os 45% de baixo escuros e calmos (título e busca); 15% de cima só céu (menu e luzinhas) |
| `fundo-celular.webp`    | primeira tela inteira | 1170 x 2532 | não                | metade de baixo escura e calma; 15% de cima só céu                                      |

Computador:

```
Vista ampla de uma cidade brasileira do interior ao anoitecer de Natal, vista do alto. Avenida larga com canteiro central e árvores enroladas em luzinhas douradas, prédios médios com janelas acesas, igreja moderna iluminada ao longe. Céu roxo e azul com faixa laranja no horizonte. Prédios e luzes concentrados na faixa do meio da imagem, entre 25% e 55% da altura. Topo só com céu limpo. Os 45% de baixo bem escuros, em azul noite, com poucos detalhes e brilhos desfocados. Clima quente e festivo, foto realista com leve toque de ilustração. Sem texto, sem letras, sem placas, sem logotipos, sem pessoas. Horizontal 16:9.
```

Celular:

```
Cidade brasileira do interior ao anoitecer de Natal, vista do alto, em formato vertical. Avenida com árvores enroladas em luzinhas douradas, prédios médios com janelas acesas, igreja moderna iluminada. Céu roxo e azul com faixa laranja no horizonte. Prédios e luzes só na faixa entre 20% e 50% da altura. Topo só com céu limpo. Metade de baixo bem escura, em azul noite, quase sem detalhes, com poucos brilhos desfocados. Clima quente e festivo, foto realista com leve toque de ilustração. Sem texto, sem letras, sem placas, sem logotipos, sem pessoas. Vertical 9:19,5.
```

## Modelo 2, cardápio: `public/natal/2-ceia/`

| Arquivo                | Onde entra                               | Tamanho     | Fundo transparente | Área livre                                                                             |
| ---------------------- | ---------------------------------------- | ----------- | ------------------ | -------------------------------------------------------------------------------------- |
| `mesa-computador.webp` | lado esquerdo, tela dividida             | 1600 x 2000 | não                | nenhum texto por cima; deixe o prato principal no centro, as bordas podem ser cortadas |
| `mesa-celular.webp`    | faixa abaixo da busca (celular e tablet) | 1600 x 1000 | não                | nenhum texto por cima; prato principal no centro                                       |

Computador:

```
Mesa de ceia de Natal brasileira vista exatamente de cima. Toalha xadrez verde-escura com fios vermelhos, pratos brancos com borda dourada, panettone cortado no centro, tigelas com farofa, lentilha, nozes e uva-passa, taças de espumante, ramos de pinheiro e frutinhas vermelhas. Luz quente vinda do lado esquerdo, sombras macias, cores ricas em verde, vinho, dourado e creme. O prato principal fica no centro e os outros são cortados pelas bordas. Foto de comida realista. Sem texto, sem letras, sem rótulos, sem embalagens, sem logotipos, sem pessoas, sem mãos. Vertical 4:5.
```

Celular:

```
Mesa de ceia de Natal brasileira vista exatamente de cima, em formato horizontal. Toalha xadrez verde-escura com fios vermelhos, panettone cortado em um prato branco de borda dourada no centro, tigelas de farofa e nozes cortadas pelas bordas, ramos de pinheiro e frutinhas vermelhas. Luz quente vinda do lado esquerdo, sombras macias, cores em verde, vinho, dourado e creme. Foto de comida realista. Sem texto, sem letras, sem rótulos, sem embalagens, sem logotipos, sem pessoas, sem mãos. Horizontal 16:10.
```

## Modelo 3, presentes: `public/natal/3-presente/`

A mesma imagem serve para computador e celular. As três precisam parecer da mesma família: gere em sequência e
mantenha o mesmo estilo.

| Arquivo         | Onde entra    | Tamanho     | Fundo transparente | Área livre                                                        |
| --------------- | ------------- | ----------- | ------------------ | ----------------------------------------------------------------- |
| `mercavel.webp` | caixa verde   | 1200 x 1200 | sim                | nenhum texto por cima; objeto inteiro, com 5% de folga nas bordas |
| `bombavel.webp` | caixa amarela | 1200 x 800  | sim                | igual                                                             |
| `medivel.webp`  | caixa rosa    | 1200 x 800  | sim                | igual                                                             |

Mercavel:

```
Sacola de papel pardo cheia de compras de Natal: panettone, garrafa de espumante, uvas, pão, nozes e um ramo de pinheiro, com uma fita vermelha. Ilustração 3D fofa, formas arredondadas, acabamento fosco, luz suave de estúdio vinda da esquerda. Objeto único, inteiro e centralizado, com fundo transparente. Sem texto, sem letras, sem rótulos, sem logotipos, sem pessoas. Quadrado 1:1.
```

Bombavel:

```
Carro compacto vermelho visto de lado, com um pinheirinho de Natal amarrado no teto por uma fita. Ilustração 3D fofa, formas arredondadas, acabamento fosco, luz suave de estúdio vinda da esquerda. Objeto único, inteiro e centralizado, com fundo transparente. Sem texto, sem letras, sem placa, sem marca, sem logotipos, sem pessoas. Horizontal 3:2.
```

Medivel:

```
Caixinha de remédio branca e lisa, frasco de vidro âmbar sem rótulo e cartela de comprimidos, juntos, com um laço vermelho de Natal e um raminho de pinheiro. Ilustração 3D fofa, formas arredondadas, acabamento fosco, luz suave de estúdio vinda da esquerda. Conjunto inteiro e centralizado, com fundo transparente. Sem texto, sem letras, sem cruz, sem logotipos, sem pessoas. Horizontal 3:2.
```

Se o gerador não fizer fundo transparente, peça fundo branco liso e remova o fundo depois.
