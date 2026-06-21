const { client, MODELS, buildReviewMessages, parseJSON } = require('../services/hfService');

exports.streamReview = async (req, res) => {
  const { code, language = 'javascript' } = req.body;
  if (!code?.trim()) return res.status(400).json({ message: 'No code provided' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event, data) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    send('status', { message: 'Analyzing your code...' });

    const messages = buildReviewMessages(code, language);
    const model = MODELS.codeReview[0];

    const stream = await client.chat.completions.create({
      model,
      messages,
      max_tokens: 1000,
      temperature: 0.3,
      stream: true
    });

    let fullOutput = '';

    for await (const chunk of stream) {
      const token = chunk.choices?.[0]?.delta?.content || '';
      if (token) {
        fullOutput += token;
        send('token', { token });
      }
    }

    let result;
    try { result = parseJSON(fullOutput); }
    catch { result = { summary: fullOutput }; }

    send('complete', { result });
  } catch (err) {
    send('error', { message: err.message });
  } finally {
    res.end();
  }
};
