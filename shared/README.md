# shared

Regras que precisam existir no backend **e** nos clientes. O backend não compartilha código com
o workspace, então cada regra vira um arquivo JSON aqui (limites, listas fechadas, casos com o
resultado esperado) e **as duas suítes se verificam contra ele**: mudar a regra de um lado só
deixa a outra vermelha.

Arquivos só de teste e de leitura em build; nenhuma imagem Docker de produção depende deles em
tempo de execução.
