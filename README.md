# voz. — Conversor de texto em áudio

Aplicação web responsiva que transforma textos em narrações e permite gerar arquivos MP3 e WAV para salvar e compartilhar. Projeto de portfólio de desenvolvimento front-end.

## Funcionalidades

- Leitura de texto através da Web Speech API, com seleção de idioma e voz do navegador.
- Controles de velocidade, tom, pausa, retomada e interrupção.
- Contagem de caracteres e palavras, e estimativa de tempo de leitura.
- Exportação de áudio MP3 ou WAV, com voz sintética feminina, masculina ou neutra.
- Player para ouvir o arquivo antes de baixar e compartilhamento nativo em dispositivos compatíveis.
- Layout adaptado a computadores e celulares.

## Tecnologias

HTML5, CSS3, JavaScript moderno, Web Speech API, Web Audio/HTML Audio, Blob API e Web Share API.

A exportação usa as bibliotecas meSpeak (síntese de voz) e LAME (codificação MP3), carregadas por CDN no navegador; nenhuma chave de API ou backend é necessário. A exportação gera uma voz sintética distinta das vozes do sistema utilizadas na leitura. O primeiro uso da exportação requer acesso à internet para carregar as bibliotecas.

## Executar localmente

1. Extraia os arquivos em uma pasta.
2. Abra a pasta no VS Code. Use a extensão Live Server para servir o arquivo `index.html` ou, se tiver Python instalado, execute `python -m http.server 8000` e abra `http://localhost:8000`.
3. Digite um texto e clique em **Ouvir texto** ou **Gerar áudio**.

## Estrutura

- `index.html`: interface.
- `style.css`: estilos e adaptação responsiva.
- `app.js`: leitura pelo navegador, controles e contadores.
- `export.js`: síntese exportável, codificação MP3, download e compartilhamento.

## Publicação no GitHub Pages

Crie um repositório, envie os quatro arquivos de código e este README na raiz. Em **Settings > Pages**, selecione a publicação a partir de uma branch, escolha `main` e a pasta `/ (root)` e salve. O GitHub exibirá o endereço publicado quando estiver pronto.

## Limitações

- A disponibilidade das vozes de leitura depende do navegador e do dispositivo.
- Cada arquivo exportável permite até 5.000 caracteres.
- Compartilhamento nativo de arquivos depende do navegador, sistema operacional e contexto HTTPS; o download é uma alternativa.
- Não há geração de voz neural ou clonagem de voz.
- O funcionamento da interface e do áudio deve ser validado nos dispositivos de destino.

## Bibliotecas externas

- [meSpeak.js](https://www.masswerk.at/mespeak/) — Norbert Landsteiner, GNU GPL v3, carregado via jsDelivr (pacote mespeak 2.0.2).
- [LAME / lamejs](https://github.com/zhuker/lamejs) — codificador MP3, carregado por @breezystack/lamejs 1.2.7 via jsDelivr. Consulte os avisos e as licenças dos respectivos projetos antes de redistribuir ou modificar suas bibliotecas.

O código do aplicativo pode ser apresentado como projeto de portfólio; a escolha de licença para o código próprio fica a cargo de quem publicar o repositório.
