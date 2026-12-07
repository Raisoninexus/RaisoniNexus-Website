(function initializeNexusAI() {
  const client = window.rnSupabaseClient;
  if (!client) return;

  const root = document.createElement('aside');
  root.className = 'nexus-ai';
  root.setAttribute('aria-label', 'Nexus AI assistant');
  root.innerHTML = `
    <button class="nexus-ai-launcher" type="button" aria-expanded="false" aria-controls="nexus-ai-panel">
      <span aria-hidden="true">✦</span><span>Nexus AI</span>
    </button>
    <section class="nexus-ai-panel" id="nexus-ai-panel" hidden>
      <header>
        <div><span aria-hidden="true">✦</span><strong>Nexus AI</strong></div>
        <button type="button" class="nexus-ai-close" aria-label="Close Nexus AI">×</button>
      </header>
      <div class="nexus-ai-toolbar">
        <label class="sr-only" for="nexus-ai-history">Chat history</label>
        <select id="nexus-ai-history" class="input" aria-label="Chat history">
          <option value="">Recent conversations</option>
        </select>
        <button type="button" class="nexus-ai-new">New</button>
        <button type="button" class="nexus-ai-delete" disabled>Delete</button>
      </div>
      <div class="nexus-ai-messages" role="log" aria-live="polite"></div>
      <form class="nexus-ai-form">
        <label class="sr-only" for="nexus-ai-input">Ask Nexus AI</label>
        <input id="nexus-ai-input" class="input" maxlength="4000" placeholder="Ask about your study plan..." autocomplete="off" />
        <button class="primary-btn" type="submit">Send</button>
      </form>
    </section>
  `;
  document.body.appendChild(root);

  const launcher = root.querySelector('.nexus-ai-launcher');
  const panel = root.querySelector('.nexus-ai-panel');
  const close = root.querySelector('.nexus-ai-close');
  const form = root.querySelector('.nexus-ai-form');
  const input = root.querySelector('#nexus-ai-input');
  const messages = root.querySelector('.nexus-ai-messages');
  const history = root.querySelector('#nexus-ai-history');
  const newChat = root.querySelector('.nexus-ai-new');
  const deleteChat = root.querySelector('.nexus-ai-delete');
  let conversationId = null;
  let requestPending = false;
  let signedIn = false;

  function appendMessage(role, content, isError = false) {
    const message = document.createElement('div');
    message.className = `nexus-ai-message ${role}${isError ? ' error' : ''}`;
    message.textContent = content;
    messages.appendChild(message);
    messages.scrollTop = messages.scrollHeight;
    return message;
  }

  function showWelcome() {
    messages.replaceChildren();
    appendMessage(
      'assistant',
      signedIn
        ? 'Hi. Ask an academic question or tell me what you are studying.'
        : 'Hi. I can help with academic questions and finding relevant resources. Sign in for the full experience.'
    );
  }

  function setCurrentConversation(id) {
    conversationId = id || null;
    deleteChat.disabled = !conversationId || requestPending;
    history.value = conversationId || '';
  }

  async function refreshConversationList(selectedId = conversationId) {
    const { data, error } = await client
      .from('ai_conversations')
      .select('id, title')
      .order('updated_at', { ascending: false })
      .limit(30);
    if (error) throw error;

    history.replaceChildren(new Option('Recent conversations', ''));
    for (const conversation of data || []) {
      history.add(new Option(conversation.title || 'New conversation', conversation.id));
    }

    if (selectedId && (data || []).some((conversation) => conversation.id === selectedId)) {
      setCurrentConversation(selectedId);
    } else {
      setCurrentConversation(null);
    }
  }

  async function loadConversation(id) {
    if (!id) {
      setCurrentConversation(null);
      showWelcome();
      return;
    }

    const { data, error } = await client
      .from('ai_messages')
      .select('role, content')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;

    setCurrentConversation(id);
    messages.replaceChildren();
    const recentMessages = (data || []).reverse();
    if (!recentMessages.length) showWelcome();
    for (const message of recentMessages) {
      const node = appendMessage(message.role, message.content);
      if (message.role === 'assistant') addCopyButton(node, message.content);
    }
  }

  async function syncConversationHistory() {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      signedIn = false;
      history.replaceChildren(new Option('Sign in to view history', ''));
      setCurrentConversation(null);
      showWelcome();
      return;
    }
    signedIn = true;
    if (!conversationId) showWelcome();
    await refreshConversationList();
  }

  function addCopyButton(message, content) {
    const copy = document.createElement('button');
    copy.className = 'nexus-ai-copy';
    copy.type = 'button';
    copy.textContent = 'Copy';
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(content);
        copy.textContent = 'Copied';
      } catch (error) {
        console.error('Could not copy Nexus AI response:', error);
        copy.textContent = 'Copy failed';
      }
      setTimeout(() => { copy.textContent = 'Copy'; }, 1800);
    });
    message.appendChild(copy);
  }

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    if (!open) return;
    input.focus();
    syncConversationHistory().catch((error) => {
      console.error('Could not load Nexus AI history:', error);
      appendMessage('assistant', 'Chat history could not be loaded. Please try again.', true);
    });
  }

  launcher.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => setOpen(false));
  newChat.addEventListener('click', () => {
    setCurrentConversation(null);
    showWelcome();
    input.focus();
  });
  history.addEventListener('change', async () => {
    const previousId = conversationId;
    try {
      await loadConversation(history.value);
    } catch (error) {
      setCurrentConversation(previousId);
      console.error('Could not load Nexus AI conversation:', error);
      appendMessage('assistant', 'That conversation could not be loaded. Please try again.', true);
    }
  });
  deleteChat.addEventListener('click', async () => {
    if (!conversationId || requestPending || !window.confirm('Delete this conversation and its messages? This cannot be undone.')) return;
    deleteChat.disabled = true;
    try {
      const { error } = await client.from('ai_conversations').delete().eq('id', conversationId);
      if (error) throw error;
      setCurrentConversation(null);
      showWelcome();
      try {
        await refreshConversationList(null);
      } catch (historyError) {
        console.error('Conversation was deleted, but history did not refresh:', historyError);
        appendMessage('assistant', 'The conversation was deleted, but the history list could not be refreshed.', true);
      }
    } catch (error) {
      console.error('Could not delete Nexus AI conversation:', error);
      appendMessage('assistant', 'The conversation could not be deleted. Please try again.', true);
    } finally {
      deleteChat.disabled = !conversationId;
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message || requestPending) return;

    try {
      const { data: { session }, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) {
        window.location.assign(`login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      signedIn = true;
    } catch (error) {
      console.error('Could not verify Nexus AI session:', error);
      appendMessage('assistant', 'Your session could not be verified. Please try again.', true);
      return;
    }

    appendMessage('user', message);
    input.value = '';
    const responseNode = appendMessage('assistant', 'Thinking...');
    const submit = form.querySelector('[type="submit"]');
    requestPending = true;
    submit.disabled = true;
    input.disabled = true;
    newChat.disabled = true;
    deleteChat.disabled = true;

    try {
      const { data, error } = await client.functions.invoke('nexus-ai', {
        body: { message, conversationId }
      });
      if (data?.conversationId) setCurrentConversation(data.conversationId);
      if (error) throw error;
      if (data?.setupRequired) {
        responseNode.textContent = data.answer || 'Nexus AI is not configured yet.';
        return;
      }
      if (!data?.ok || typeof data.answer !== 'string' || !data.answer.trim()) {
        throw new Error(data?.error || 'Nexus AI returned an invalid response.');
      }
      responseNode.textContent = data.answer;
      addCopyButton(responseNode, data.answer);
      try {
        await refreshConversationList(conversationId);
      } catch (historyError) {
        console.error('Nexus AI response was saved, but history did not refresh:', historyError);
        appendMessage('assistant', 'Your reply was saved, but the history list could not be refreshed.', true);
      }
    } catch (error) {
      console.error('Nexus AI request failed:', error);
      responseNode.textContent = error?.message || 'Nexus AI is unavailable right now.';
      responseNode.classList.add('error');
    } finally {
      requestPending = false;
      submit.disabled = false;
      input.disabled = false;
      newChat.disabled = false;
      deleteChat.disabled = !conversationId;
      messages.scrollTop = messages.scrollHeight;
      input.focus();
    }
  });

  showWelcome();
})();
