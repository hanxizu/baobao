import { Hono } from 'hono';
import { handleQuoteImage } from '../handlers/on-quote-image.js';
import { parseXmlMessage, decryptMessage, verifySignature } from '../utils/wecom-crypto.js';
import { logger } from '../utils/logger.js';

const channel = new Hono();

// 渠道群回调（与 wecom 回调相同，这里作为独立入口便于区分）
channel.post('/callback', async (c) => {
  const { msg_signature, timestamp, nonce } = c.req.query();
  const token = process.env.WECOM_TOKEN!;
  const encodingKey = process.env.WECOM_ENCODING_KEY!;

  try {
    const body = await c.req.text();
    const xmlData = await parseXmlMessage(body);
    const encrypt = xmlData.xml?.Encrypt;

    if (!encrypt) {
      return c.text('Bad request', 400);
    }

    const isValid = verifySignature(token, timestamp, nonce, encrypt, msg_signature);
    if (!isValid) {
      return c.text('Invalid signature', 403);
    }

    const decrypted = await decryptMessage(encodingKey, encrypt);
    const msgXml = await parseXmlMessage(decrypted.message);
    const msg = msgXml.xml;

    if (msg.MsgType === 'image') {
      return await handleQuoteImage(c, msg);
    }

    return c.text('ok');
  } catch (error) {
    logger.error('Channel callback error', { error });
    return c.text('Error', 500);
  }
});

export default channel;