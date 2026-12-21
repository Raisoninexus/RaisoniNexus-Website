import { createClient } from 'npm:@supabase/supabase-js@2.49.10';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
const huggingFaceToken = Deno.env.get('HUGGINGFACE_API_TOKEN');
const huggingFaceModel = Deno.env.get('HUGGINGFACE_MODEL') || 'Qwen/Qwen2.5-7B-Instruct';
const siteUrl = Deno.env.get('SITE_URL') || 'https://raisoninexus-website.vercel.app';

const corsHeaders = {
  'Access-Control-Allow-Origin': siteUrl,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  if (!supabaseUrl || !supabaseAnonKey) return json({ error: 'Nexus AI is not configured.' }, 503);

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return json({ error: 'Sign in to use Nexus AI.' }, 401);
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) return json({ error: 'Your session has expired.' }, 401);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json({ error: 'Invalid request body.' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return json({ error: 'Enter a message for Nexus AI.' }, 400);
  if (message.length > 4000) return json({ error: 'Messages are limited to 4,000 characters.' }, 400);

  if (!geminiApiKey && !huggingFaceToken) {
    return json({
      ok: false,
      setupRequired: true,
      answer: 'Nexus AI is ready but no AI provider is configured yet. Ask the administrator to add GEMINI_API_KEY or HUGGINGFACE_API_TOKEN.'
    }, 200);
  }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (body.resourceId !== undefined && body.resourceId !== null &&
    (typeof body.resourceId !== 'string' || !uuidPattern.test(body.resourceId))) {
    return json({ error: 'Invalid resource.' }, 400);
  }
  if (body.conversationId !== undefined && body.conversationId !== null &&
    (typeof body.conversationId !== 'string' || !uuidPattern.test(body.conversationId))) {
    return json({ error: 'Invalid conversation.' }, 400);
  }

  let resourceContext = '';
  if (typeof body.resourceId === 'string' && body.resourceId) {
    const { data: resource, error: resourceError } = await client
      .from('resources')
      .select('title, description, resource_type')
      .eq('id', body.resourceId)
      .eq('status', 'published')
      .maybeSingle();
    if (resourceError) {
      console.error('Nexus AI resource context lookup failed:', resourceError);
      return json({ error: 'The supplied resource context could not be loaded.' }, 500);
    }
    if (resource) {
      resourceContext = [
        'The student supplied this resource as context:',
        `Title: ${resource.title}`,
        `Description: ${resource.description || 'Not provided'}`,
        `Type: ${resource.resource_type || 'Not provided'}`
      ].join('\n');
    }
  }

  const requestedConversationId = typeof body.conversationId === 'string' ? body.conversationId : '';
  let conversationId = requestedConversationId;
  let conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  if (conversationId) {
    const { data: conversation, error: conversationError } = await client
      .from('ai_conversations')
      .select('id')
      .eq('id', conversationId)
      .maybeSingle();
    if (conversationError) {
      console.error('Nexus AI conversation lookup failed:', conversationError);
      return json({ error: 'Chat history could not be loaded.' }, 500);
    }
    if (!conversation) return json({ error: 'Conversation not found.' }, 404);

    const { data: previousMessages, error: historyError } = await client
      .from('ai_messages')
      .select('role, content')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (historyError) {
      console.error('Nexus AI message history lookup failed:', historyError);
      return json({ error: 'Chat history could not be loaded.' }, 500);
    }
    conversationHistory = (previousMessages || []).reverse();
  } else {
    const { data: conversation, error: createError } = await client
      .from('ai_conversations')
      .insert({ user_id: user.id, title: message.slice(0, 72) })
      .select('id')
      .single();
    if (createError || !conversation) {
      console.error('Nexus AI conversation creation failed:', createError);
      return json({ error: 'A new conversation could not be started.' }, 500);
    }
    conversationId = conversation.id;
  }

  const { error: userMessageError } = await client
    .from('ai_messages')
    .insert({ conversation_id: conversationId, role: 'user', content: message });
  if (userMessageError) {
    console.error('Nexus AI user message save failed:', userMessageError);
    return json({ error: 'Your message could not be saved.', conversationId }, 500);
  }

  const systemPrompt =
    'You are Nexus AI, a helpful academic assistant for Raisoni Nexus students. ' +
    'Be accurate, concise, and transparent. Never claim to have read a PDF or file unless its text was explicitly supplied. ' +
    'Do not invent college policies or academic facts. If context is insufficient, say what is missing.';

  try {
    let answer = '';
    if (geminiApiKey) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [
              ...conversationHistory.map((item) => ({
                role: item.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: item.content }]
              })),
              { role: 'user', parts: [{ text: `${resourceContext ? `${resourceContext}\n\n` : ''}${message}` }] }
            ],
            generationConfig: { temperature: 0.4, maxOutputTokens: 700 }
          })
        }
      );
      if (!response.ok) throw new Error(`AI provider returned ${response.status}.`);
      const data = await response.json();
      answer = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || '').join('').trim() || '';
    } else {
      const response = await fetch(
        `https://router.huggingface.co/v1/chat/completions`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${huggingFaceToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: huggingFaceModel,
            messages: [
              { role: 'system', content: systemPrompt },
              ...conversationHistory,
              { role: 'user', content: `${resourceContext ? `${resourceContext}\n\n` : ''}${message}` }
            ],
            temperature: 0.4,
            max_tokens: 700
          })
        }
      );
      if (!response.ok) throw new Error(`AI provider returned ${response.status}.`);
      const data = await response.json();
      answer = data.choices?.[0]?.message?.content?.trim() || '';
    }

    if (!answer) throw new Error('The AI provider returned an empty response.');
    const { error: assistantMessageError } = await client
      .from('ai_messages')
      .insert({ conversation_id: conversationId, role: 'assistant', content: answer });
    if (assistantMessageError) {
      console.error('Nexus AI response save failed:', assistantMessageError);
      return json({ error: 'The reply was generated but could not be saved.', conversationId }, 500);
    }

    const { error: updateError } = await client
      .from('ai_conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', conversationId);
    if (updateError) {
      console.error('Nexus AI conversation timestamp update failed:', updateError);
      return json({ error: 'The reply was saved, but chat history could not be updated.', conversationId }, 500);
    }

    return json({ ok: true, answer, conversationId });
  } catch (error) {
    console.error('Nexus AI provider failed:', error);
    return json({ error: 'Nexus AI could not answer right now. Please try again later.', conversationId }, 502);
  }
});
