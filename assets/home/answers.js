// Local, deterministic replies for the portable preview. No message leaves the browser.
(() => {
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  const topics = {
    workshop: /\b(workshops?|training|formacao|lideranca|leadership|direcao|executives?)\b/,
    video: /\b(videos?|anuncios?|ads?|advertising|publicidade|flik|chaze|reels?|tiktok)\b/,
    assistant: /\b(assistentes?|assistants?|agents?|agentes?|chatbots?|bots?|concierge|bond|telegram|imobiliari\w*|real estate|customer support|customer service|atendimento)\b/,
    building: /\b(constru\w*|buildings?|builders?|plantas?|drawings?|floor plans?|obras?|empreiteir\w*)\b/,
    accounts: /\b(contabil\w*|accounting|bookkeeping|invoices?|faturas?|facturas?|recibos?|receipts?|faturacao)\b/,
    systems: /\b(integra\w*|erp|crm|primavera|cegid|sap|sage|phc|excel|emails?|software|sistemas?|systems?|spreadsheets?)\b/,
    web3: /\b(web ?3|blockchain|tokens?|tokenomics|crypto|cripto\w*|defi)\b/,
    grants: /\b(prr|portugal 2030|funding|grants?|financiamento|apoios?)\b/,
  };
  const topicOf = text => Object.keys(topics).find(key => topics[key].test(text));

  window.danielaOfflineReply = (message, lang, history = []) => {
    const say = (pt, en) => /^pt/i.test(lang) ? pt : en;
    const text = normalize(message);
    const current = topicOf(text);
    const recent = history.slice(-6).reverse().filter(turn => turn.role === 'user')
      .map(turn => topicOf(normalize(turn.content))).find(Boolean);
    const topic = current || recent;

    if (/\b(contact\w*|contat\w*|marcar|agendar|reuniao|whatsapp|telefone|telemovel|falar com|falo com|ligar ao pedro|talk to|speak to|reach|meeting|book a call|schedule|phone)\b/.test(text))
      return say('Pode falar com o Pedro por email ou WhatsApp. Para a conversa de 20 minutos, basta indicar uma tarefa que ocupa a equipa e o software que usa.',
        'You can reach Pedro by email or WhatsApp. For a 20-minute chat, mention one time-consuming task and the software your team uses.');
    if (/\b(custa\w*|custos?|precos?|quanto fica|valores?|quanto cobram|how much|costs?|pricing|prices?|rates?|fees?|budget|pedir um orcamento)\b/.test(text) || text === 'quanto e')
      return say('O preço depende do trabalho e das integrações. Para pedir uma estimativa ao Pedro, indique o que precisa, com que frequência e que ferramentas usa.',
        'Pricing depends on the work and integrations involved. For an estimate, tell Pedro what you need, how often and which tools you use.');
    if (/\b(prazos?|demora\w*|quanto tempo|duracao|how long|timelines?|time frame|how soon|delivery time)\b/.test(text)) {
      if (topic === 'workshop') return say('O workshop para a direção dura meio dia.', 'The executive workshop takes half a day.');
      if (topic === 'video') return say('Na CHAZE, as três fotos e o anúncio ficaram prontos em menos de uma hora. O prazo depende do formato e do material disponível.',
        'For CHAZE, three photos and an ad took under an hour. Timing depends on the format and the material available.');
      return say('A avaliação inicial demora duas semanas. No final, recebe uma estimativa de custo e prazo para cada processo selecionado.',
        'The initial assessment takes two weeks. You get a cost and implementation timeline for each shortlisted process.');
    }
    if (/\b(quem e o pedro|who is pedro|about pedro)\b/.test(text))
      return say('O Pedro Febrero é economista e tecnólogo em Lisboa. Foi VP de Engenharia Web3 na RealFevr e deu aulas na NOVA e na Universidade de Leeds.',
        'Pedro Febrero is an economist and technologist in Lisbon. He was VP of Web3 Engineering at RealFevr and taught at NOVA and the University of Leeds.');
    if (/\b(servicos?|services?|oferecem|what do you do|what can you do|o que fazem|consultoria|consulting)\b/.test(text) && !current)
      return say('O Pedro avalia onde a IA compensa, automatiza tarefas, cria assistentes e anúncios em vídeo e dá formação. Que parte do seu trabalho gostaria de simplificar?',
        'Pedro finds where AI pays off, automates tasks, builds assistants, makes video ads and trains teams. Which part of your work would you like to simplify?');

    const example = /\b(exemplos?|examples?|casos?|case stud\w*|portfolio|demo|demonstracao|show me)\b/.test(text);
    const more = /^(sim|yes|ok|claro|mais|more|go on|tell me more|how|como|como funciona|how does it work|explique|e depois|what next)( por favor| please)?$/.test(text);
    if (/\b(quem es|quem e a daniela|quem e voce|who are you|who is daniela)\b/.test(text))
      return say('Sou a Daniela, a assistente virtual. Posso explicar o trabalho do Pedro ou mostrar como funciona a concierge da Bond Maison.',
        'I’m Daniela, the virtual assistant. I can explain Pedro’s work or show how the Bond Maison concierge works.');
    switch (current || ((example || more) && recent) || (example && 'building')) {
      case 'building':
        return say('Uma construtora portuguesa levava 30 a 60 dias a passar das plantas ao orçamento e à lista de materiais. Com IA integrada no Cegid Primavera, passou a fazê-lo em poucas horas. Pode explorar o processo na demo.',
          'A Portuguese builder needed 30–60 days to turn plans into estimates and material lists. With AI in Cegid Primavera, it now takes a few hours. You can explore the workflow in the demo.');
      case 'assistant':
        return say('Na Bond Maison, a Daniela apresenta imóveis no Telegram, responde a compradores e mostra o progresso da obra a qualquer hora. Que perguntas recebe mais vezes?',
          'At Bond Maison, Daniela shows properties on Telegram, answers buyer questions and shares construction updates around the clock. What questions do you get most often?');
      case 'video':
        return say('O Pedro transforma fotos de produtos em anúncios com voz e legendas. Para a CHAZE, criou três fotos e um vídeo de dez segundos em menos de uma hora.',
          'Pedro turns product photos into ads with voiceover and captions. For CHAZE, he made three shots and a ten-second video in under an hour.');
      case 'accounts':
        return say('Pode automatizar a leitura de faturas e recibos e o lançamento dos dados no programa de contabilidade. Que software usa a sua equipa?',
          'AI can read invoices and receipts and enter the details in your accounting software. Which system does your team use?');
      case 'systems':
        return say('O Pedro integra a IA no email, CRM, ERP ou Excel da equipa. Por exemplo, pode preparar respostas a clientes e orçamentos sem mudar de sistema.',
          'Pedro connects AI to your existing email, CRM, ERP or Excel files. It can draft customer replies and quotes without switching systems.');
      case 'workshop':
        return say('Há um workshop de meio dia para a direção sobre aplicações e custos da IA. O Pedro também pode acompanhar a equipa alguns dias por mês.',
          'Pedro runs a half-day workshop for executives on AI applications and costs. He can also work with the team a few days a month.');
      case 'web3':
        return say('O Pedro foi VP de Engenharia Web3 na RealFevr. Trabalha no desenho económico de tokens, na distribuição, nos incentivos e na estratégia de lançamento.',
          'Pedro was VP of Web3 Engineering at RealFevr. He advises on token economics, distribution, incentives and launch strategy.');
      case 'grants':
        return say('O Pedro executa projetos de IA com financiamento aprovado e prepara a documentação técnica para o PRR e o Portugal 2030.',
          'Pedro implements funded AI projects and prepares the technical documentation for PRR and Portugal 2030.');
    }
    if (/\b(automat\w*|tarefas?|tasks?|workflow\w*|process\w*|comec\w*|start|quotes?|orcamentos?)\b/.test(text) || more)
      return say('Comece por uma tarefa repetitiva, como preparar orçamentos, lançar faturas ou responder a clientes. Qual destas ocupa mais tempo à sua equipa?',
        'Start with a repeated task like preparing quotes, entering invoices or replying to customers. Which takes your team the most time?');
    if (/^(ola|oi|bom dia|boa tarde|boa noite|boas|hello|hi|hey|good morning|good evening)\b/.test(text))
      return say('Olá! Quer ver um projeto ou perceber o que pode automatizar na sua empresa?', 'Hi! Would you like a project example or ideas for automating work in your business?');
    return say('Posso explicar os serviços e mostrar exemplos. Para uma questão específica, pode falar diretamente com o Pedro por email ou WhatsApp.',
      'I can explain the services and show examples. For a specific question, you can reach Pedro directly by email or WhatsApp.');
  };
})();
