# Desenvolvimento do app

- Primeiro acesso: cadastrar/entrar na conta Beelieve com e-mail e senha e confirmar
  o e-mail, também usado para recuperação. Identidade por instalação do servidor;
  vínculos e dados por loja/papel. Históricos antigos exigem prova e confirmação,
  nunca coincidência de e-mail. Rascunhos/vitrine/carrinhos separam pessoas. Master
  continua separado. Acesso profissional por convite inicial, reutilizável depois
  pela conta Beelieve. Métodos antigos abaixo permanecem para migração comprovada.

- Desde 2.29.0, o acesso preferencial usa usuário e senha por loja/papel com sessão
  renovável. Não persistir senha ou códigos de recuperação. Código público da loja
  é identificação, convite secreto do Master é cadastro/recuperação do responsável.
  Ativação por aparelho permanece apenas na transição. Token inválido oferece login
  e recuperação, sem substituir a identidade silenciosamente. Renovação não repete
  POST/PUT/DELETE de negócio nem envia rascunhos ou pendências.

- Este repositório é o produto mobile, com cliente e administração. O servidor/API
  é outro produto e tem versão independente. Não vincule versões de APK às do backend.
- `release.json` define versionName e versionCode para build local e GitHub Actions.
  Aumente o code para cada atualização distribuída e preserve a chave permanente.
- Desenvolvimento web na porta 6002; outras portas expostas devem estar entre 6001 e 6010.
- O servidor local usa 6001. Em um celular, localhost aponta para o aparelho, não o PC.
- Não registre chaves, senhas, `.env`, builds ou ferramentas baixadas no Git.
- `npm run check` verifica sintaxe; `npm run android:prepare` prepara e sincroniza Android;
  `scripts/release.ps1` gera APK e pacote web. Android Studio é opcional.
- Melhorias da administração podem ser adotadas no servidor como artefato versionado.
  Não copie arquivos automaticamente para o servidor em cada build do app.
- O app abre na vitrine; QR identifica loja e servidor sem campos técnicos no cliente.
  Use assets.json como lista de arquivos ativos. Não reative o fluxo de catálogo
  separado ou publicação técnica de produtos na experiência de compra.
- A administração usa rascunhos no IndexedDB só para configurações; publicá-las exige
  Enviar alterações. Operação (status de pedidos, orçamentos, agenda do salão) é confirmada
  em diálogo e enviada na hora; estoque, despensa, produção e agenda de encomendas vão ao
  salvar. Nunca enviar pendências ao abrir, atualizar ou reconectar.
- Dados e credenciais devem ser separados por loja e servidor, inclusive pedidos,
  perfil, carrinho, benefícios e rascunhos. Permita celular e computador simultâneos.
- Profissionais do salão são exceção ao envio manual por sincronização: apresentar
  resumo e confirmação por ação, depois enviar imediatamente. Sem envio de pendências
  ao abrir/reconectar; tentar novamente exige revisão e nova confirmação.
  O dono/lojista usa a mesma confirmação nas ações de agenda; configurações seguem com rascunho.
- Nas telas do salão, ações usam ícones com title/aria-label; escolhas de valor,
  como vagas por horário, mantêm seu conteúdo. Identifique sempre papel e loja.
- Painéis exibem só a parcela financeira do papel autenticado. Preço pode vir do
  salão ou do profissional autorizado, sem expor acordos/repasse ao cliente.
- Preço definido pelo profissional: o dono configura o percentual do salão e o
  restante pertence ao profissional. O painel profissional mostra só operação e
  repasses próprios, sem faturamento do salão ou dados de colegas.

- Usabilidade prevalece sobre ícones isolados: ações em cards, formulários e confirmações mantêm texto visível com ícone de apoio; navegação tem rótulo. Favoritos usa coração, Benefícios usa presente.

- Online/offline profissional é escolha operacional para novas reservas. Ausências/revogação sinalizam compromissos para recuperação pelo dono; remanejamento exige aceite do cliente. Não cancelar nem transferir silenciosamente. Capacidade histórica sem registro deve aparecer desconhecida.

- Exceção visual da ficha técnica: somente dois ícones no cabeçalho, salvar e sair, sem texto visível e com title/aria-label. Não duplicar saída no rodapé. Salvar mantém o editor aberto; saída com alterações não salvas oferece salvar/descartar/continuar.

- Ativação administrativa: o mesmo código pode autorizar celular e computador opcional, com chaves independentes. Não revogar o primeiro ao ativar o segundo. Repetições idempotentes não consomem outra autorização. Convites profissionais continuam separados.

- Campanhas: só cliente com consentimento válido entra em ranking ou recebe oferta; nunca pré-marcar nem condicionar compra. Envio só após confirmação, sem reenvio automático. Dados não cruzam lojas.

- Kits: produção de preparo fica reservada fora do saldo de venda e nunca altera a produção comum. Ficha do kit é configuração; montar, reservar e preparar são operação, com confirmação e envio na hora.

- Central de notificações: somente cinco prévias recentes; contador representa todas as não lidas. Tocar abre o detalhe completo e lê só aquele aviso; Ver navega apenas quando existir ação válida, preservando loja e papel. Não apagar histórico para limitar a interface.

- Promoções de vitrine: destacam itens já publicados com moldura por um período, sem mudar estoque ou agenda. Preço promocional é opcional (porcentagem sobre o original ou valor direto), vale só no período e nunca reescreve o preço do cadastro; no fim o original volta, inclusive para a sobra. No salão só vale onde o salão define o preço. São operação: confirmação e envio na hora, sem reenvio automático. Nunca apagar promoções; encerradas e canceladas ficam no histórico. Item inativo é ativado no início; encerrar não desativa. Não confundir com Campanhas (ofertas com consentimento).

- Estoque na compra: o saldo é de quem confirma o pedido primeiro; o carrinho não reserva. O servidor recusa o que excede e o app ajusta o carrinho ao saldo atual. Produto sem estoque vai para o fim da lista e só entra no carrinho como encomenda (orçamento com data).

- Encomenda é produção nova, separada do saldo de venda: aceitar o orçamento não baixa estoque, e o que é produzido para ela não aparece na vitrine. Usar o estoque de venda numa encomenda é escolha do lojista, com confirmação e envio na hora. Cancelar devolve só o que saiu do estoque. Pedido (verde), Encomenda (roxo) e Orçamento (âmbar) têm etiqueta e cor próprias em todas as listas.

- Central de mensagens: o sino mostra no máximo cinco NÃO LIDAS mais recentes e
  repõe a prévia conforme a leitura. Mensagens mantém histórico paginado, com
  estado Lida/Não lida, tipo com ícone e cor. Não apagar histórico para limitar a interface.

- Conta do cliente: recuperação comprova passkey, código de uso único ou e-mail previamente
  verificado; nunca une históricos por nome, telefone ou e-mail não verificado. Dados e métodos
  ficam por loja. Mostrar códigos uma vez e permitir guardá-los antes de recarregar a tela.
- Privacidade: compras/agendamentos não exigem consentimento de marketing. Exclusão é
  solicitação com confirmação e revisão, sem cancelar operações ou prometer apagar registros
  sujeitos a conservação. Marcadores e registro separado de exclusões devem impedir sua
  reintrodução por rascunhos antigos ou restauração de backup. Não registrar segredos.

- Endereços do servidor: Master mantém padrão/alternativa e chaveamento confirmado.
  Aplicativos só aceitam novo destino após verificar a identidade assinada do servidor;
  ID de loja não comprova migração. Preservar credenciais, perfis e rascunhos por
  loja/papel; não fundir contas de URLs antigas nem enviar pendências ao chavear.
  Nunca reenviar POST/PUT/DELETE automaticamente em falha de rede. Não copiar cookies
  ou chaves privadas entre origens web. Informar o limite de aparelhos que não receberam
  configuração antes de a URL antiga sair do ar; não prometer atualização de 100% offline.
